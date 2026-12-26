"""fetch-security-news.py のテスト（#126）。

リポジトリのルートで: python3 -m unittest discover -s insights/security/tests
ネットワークには接続しない（取ってくる関数を、tests/fixtures/ のファイルを返す関数に差し替える）。
"""
from __future__ import annotations

import http.client
import importlib.util
import sys
import unittest
import urllib.error
import urllib.request
from datetime import date
from pathlib import Path

HERE = Path(__file__).resolve().parent
FIX = HERE / "fixtures"
SINCE = date(2026, 12, 1)
UNTIL = date(2026, 12, 31)


def load(name: str):
    path = HERE.parent / "scripts" / f"{name}.py"
    spec = importlib.util.spec_from_file_location(name.replace("-", "_"), path)
    mod = importlib.util.module_from_spec(spec)
    # dataclass は sys.modules から自分のモジュールを引くので、実行の前に登録する
    sys.modules[spec.name] = mod
    spec.loader.exec_module(mod)
    return mod


m = load("fetch-security-news")

PAGE2 = "https://api.github.com/advisories?page=2"
ROUTES = {
    "https://example.jp/rss.rdf": "feed.rdf",
    "https://example.com/feed.rss": "feed.rss",
    "https://example.com/feed.atom": "feed.atom",
    "https://example.com/kev.json": "kev.json",
    PAGE2: "ghsa-page2.json",
}


def fake_get(url: str):
    if url.startswith("https://api.github.com/advisories?type=reviewed"):
        assert "published=2026-11-30..2026-12-31" in url, url
        if "ecosystem=actions" in url:
            return (FIX / "ghsa-page1.json").read_bytes(), {}
        assert "ecosystem=npm" in url, url
        return (FIX / "ghsa-page1.json").read_bytes(), {"link": f'<{PAGE2}>; rel="next"'}
    if url in ROUTES:
        return (FIX / ROUTES[url]).read_bytes(), {}
    raise urllib.error.URLError(f"テストに無い URL: {url}")


def config():
    return m.parse_sources((FIX / "sources.md").read_text(encoding="utf-8"))


class ParseSourcesTest(unittest.TestCase):
    def test_使うの行だけを読み手では別にする(self):
        cfg = config()
        self.assertEqual(
            [s.name for s in cfg.sources],
            ["RDF の例", "RSS の例", "URL で絞る例", "壊れた例", "Atom の例", "KEV の例", "GHSA の例", "GHSA をキーワードで絞る例"],
        )
        self.assertEqual([s.name for s in cfg.manual], ["手の例"])
        self.assertEqual(cfg.sources[0].feed, "https://example.jp/rss.rdf")
        self.assertEqual(cfg.sources[0].region, "日本")
        self.assertEqual(cfg.sources[6].feed, "npm")

    def test_キーワードとパッケージ(self):
        cfg = config()
        self.assertEqual(cfg.keywords, ["React", "Next.js", "サプライチェーン"])
        self.assertEqual(cfg.packages, ["next", "zod"])

    def test_本物のsources_mdも読める(self):
        cfg = m.parse_sources(m.SOURCES.read_text(encoding="utf-8"))
        self.assertTrue(cfg.sources)
        self.assertTrue(cfg.keywords)
        self.assertTrue(cfg.packages)
        for s in cfg.sources:
            self.assertIn(s.kind, {"rdf", "rss", "atom", "kev", "ghsa"}, s.name)
            if s.kind != "ghsa":
                self.assertTrue(s.feed.startswith("https://"), s.name)


class ParseFeedTest(unittest.TestCase):
    def test_rdf(self):
        items = m.parse_rdf((FIX / "feed.rdf").read_bytes())
        self.assertEqual(len(items), 2)
        self.assertEqual(items[0].title, "Node.js に脆弱性")
        self.assertEqual(items[0].summary, "JSON.parse の問題")
        self.assertEqual(items[0].published.date(), date(2026, 12, 18))

    def test_rss(self):
        items = m.parse_rss((FIX / "feed.rss").read_bytes())
        self.assertEqual(items[1].url, "https://example.com/news/2")
        self.assertEqual(items[1].published.date(), date(2026, 12, 16))

    def test_atom(self):
        it, _ = m.parse_atom((FIX / "feed.atom").read_bytes())
        self.assertEqual(it.url, "https://example.com/atom/1")
        self.assertEqual(it.published.date(), date(2026, 12, 5))

    def test_atomのxhtmlの要約は子要素のテキストも取る(self):
        _, it = m.parse_atom((FIX / "feed.atom").read_bytes())
        self.assertEqual(it.summary, "This week: a Next.js advisory")
        self.assertEqual(m.keyword_hits(it, ["Next.js"]), ["Next.js"])

    def test_kev(self):
        items = m.parse_kev((FIX / "kev.json").read_bytes())
        self.assertTrue(items[0].title.startswith("CVE-2025-29927 Vercel Next.js"))
        self.assertEqual(items[0].url, "https://nvd.nist.gov/vuln/detail/CVE-2025-29927")

    def test_ghsa(self):
        items = m.parse_ghsa((FIX / "ghsa-page1.json").read_bytes())
        self.assertEqual(items[0].packages, ["next"])
        self.assertEqual(items[0].title, "Next.js: cache poisoning（GHSA-aaaa-bbbb-cccc、CVE-2026-1111）")
        self.assertEqual(items[1].title, "next-mdx: XSS（GHSA-dddd-eeee-ffff）")
        # キーワードで絞るときのために、要約・ID・パッケージを照合に使う
        self.assertIn("Next.js: cache poisoning", items[0].haystack)
        self.assertIn("CVE-2026-1111", items[0].haystack)

    def test_JSONの形が違えばValueError(self):
        for data in (b'{"vulnerabilities": null}', b"[]", b'{"vulnerabilities": [null]}'):
            with self.subTest(data=data), self.assertRaises(ValueError):
                m.parse_kev(data)
        for data in (b"[null]", b"{}", b'[{"vulnerabilities": "x"}]'):
            with self.subTest(data=data), self.assertRaises(ValueError):
                m.parse_ghsa(data)

    def test_空の配列は受け付ける(self):
        self.assertEqual(m.parse_kev(b'{"vulnerabilities": []}'), [])
        self.assertEqual(m.parse_ghsa(b"[]"), [])

    def test_next_link(self):
        self.assertEqual(m.next_link(f'<{PAGE2}>; rel="next", <https://x/last>; rel="last"'), PAGE2)
        self.assertIsNone(m.next_link('<https://x/1>; rel="prev"'))
        self.assertIsNone(m.next_link(""))

    def test_next_linkがAPIの外を指していたらたどらない(self):
        for url in ("https://evil.example/advisories?page=2", "https://api.github.com/repos/x?page=2"):
            with self.subTest(url=url), self.assertRaises(ValueError):
                m.next_link(f'<{url}>; rel="next"')


class SafetyTest(unittest.TestCase):
    def redirect(self, old, new):
        req = urllib.request.Request(old, headers={"Authorization": "Bearer x"})
        return m.SameHostRedirect().redirect_request(req, None, 302, "Found", {}, new)

    def test_同じホストへのhttpsの転送には従う(self):
        self.assertEqual(self.redirect("https://a.example/feed", "https://a.example/feed2").full_url, "https://a.example/feed2")

    def test_別のホストやhttpへの転送には従わない(self):
        for new in ("https://b.example/feed", "http://a.example/feed"):
            with self.subTest(new=new), self.assertRaises(urllib.error.URLError):
                self.redirect("https://a.example/feed", new)

    def test_https以外には接続しない(self):
        with self.assertRaises(ValueError):
            m.http_get("http://example.com/feed")

    def test_大きすぎる応答は読まない(self):
        class Res:
            headers = {}

            def __enter__(self):
                return self

            def __exit__(self, *exc):
                return False

            def read(self, n):
                return b"x" * n

        class Opener:
            def open(self, req, timeout):
                return Res()

        saved = m.OPENER
        m.OPENER = Opener()
        try:
            with self.assertRaises(ValueError):
                m.http_get("https://example.com/feed")
        finally:
            m.OPENER = saved

    def test_GHSAはページの上限で打ち切ったら取りこぼしを書く(self):
        calls = []

        def endless(url):
            calls.append(url)
            return b"[]", {"link": f'<{PAGE2}>; rel="next"'}

        items, gap = m.fetch_ghsa("npm", SINCE, UNTIL, endless)
        self.assertEqual(len(calls), m.GHSA_MAX_PAGES)
        self.assertEqual(items, [])
        self.assertIn("ページの上限", gap)

    def test_本文の途中で切れても次の情報源に進む(self):
        cfg = config()

        def incomplete(url):
            if url == "https://example.jp/rss.rdf":
                raise http.client.IncompleteRead(b"partial", 100)
            return fake_get(url)

        out = m.run(cfg, SINCE, UNTIL, date(2026, 12, 27), get=incomplete)
        self.assertIn("- 取れなかった: IncompleteRead", out)
        self.assertIn("React Server Components bug", out)


class RangeTest(unittest.TestCase):
    def item(self, text):
        return m.Item(title="", url="", published=m.parse_date(text))

    def test_期間は日本時間の日付で比べる(self):
        # UTC では 11-30 だが、日本時間では 12-01
        self.assertTrue(m.in_range(self.item("Mon, 30 Nov 2026 20:00:00 GMT"), SINCE, UNTIL))
        # UTC では 12-31 だが、日本時間では 2027-01-01
        self.assertFalse(m.in_range(self.item("2026-12-31T16:00:00Z"), SINCE, UNTIL))
        self.assertTrue(m.in_range(self.item("2026-12-01T00:30:00+09:00"), SINCE, UNTIL))

    def test_日付の無いものは落とさない(self):
        self.assertTrue(m.in_range(m.Item(title="", url="", published=None), SINCE, UNTIL))


class KeywordTest(unittest.TestCase):
    def hits(self, text):
        return m.keyword_hits(m.Item(title="", url="", published=None, haystack=text), ["React", "Next.js", "サプライチェーン"])

    def test_英数字は単語で照合する(self):
        self.assertEqual(self.hits("Reactive streams"), [])
        self.assertEqual(self.hits("react-dom の不具合"), ["React"])
        self.assertEqual(self.hits("Vercel next.js 15"), ["Next.js"])

    def test_日本語は部分一致(self):
        self.assertEqual(self.hits("npm のサプライチェーン攻撃"), ["サプライチェーン"])


class RunTest(unittest.TestCase):
    def setUp(self):
        self.out = m.run(config(), SINCE, UNTIL, date(2026, 12, 27), get=fake_get)

    def section(self, name):
        start = self.out.index(f"### {name}\n")
        end = self.out.find("\n### ", start + 1)
        nxt = self.out.find("\n## ", start + 1)
        ends = [e for e in (end, nxt) if e != -1]
        return self.out[start : min(ends) if ends else None]

    def test_期間の外は落とす(self):
        s = self.section("RDF の例")
        self.assertIn("Node.js に脆弱性", s)
        self.assertNotIn("Movable Type", s)

    def test_キーワードで絞る(self):
        s = self.section("RSS の例")
        self.assertIn("React Server Components bug", s)
        self.assertIn("npm サプライチェーン攻撃", s)
        self.assertNotIn("Reactive", s)

    def test_URLで絞る(self):
        s = self.section("URL で絞る例")
        self.assertIn("Reactive streams library flaw", s)
        self.assertIn("npm サプライチェーン攻撃", s)
        self.assertNotIn("React Server Components bug", s)

    def test_KEVはベンダーと製品で絞る(self):
        s = self.section("KEV の例")
        self.assertIn("CVE-2025-29927", s)
        self.assertNotIn("Cisco", s)

    def test_GHSAはページをたどりパッケージが一致するものだけ(self):
        s = self.section("GHSA の例")
        self.assertIn("Next.js: cache poisoning", s)
        self.assertIn("Zod: memory", s)
        self.assertNotIn("next-mdx", s)
        self.assertIn("重大度: high", s)

    def test_取れなかった情報源はエラーを書いて続ける(self):
        self.assertIn("- 取れなかった: URLError", self.section("壊れた例"))
        self.assertIn("| 壊れた例 | すべて | 0 | 取れなかった | - |", self.out)
        # 壊れた例より後の情報源も、見出しだけでなく記事まで出る
        self.assertIn("Vercel security bulletin", self.section("Atom の例"))
        self.assertIn("CVE-2025-29927", self.section("KEV の例"))

    def test_GHSAをキーワードで絞れる(self):
        s = self.section("GHSA をキーワードで絞る例")
        self.assertIn("Next.js: cache poisoning", s)
        self.assertNotIn("next-mdx", s)

    def test_期間の始まりまでさかのぼれないフィードは取りこぼしありにする(self):
        # feed.atom はいちばん古いものが 2026-12-05 なので、12-01 からの期間では取りこぼしがある
        self.assertIn("| Atom の例 | すべて | 2 | 2 | あり（2026-12-05 より前） |", self.out)
        # feed.rdf は 11-30 まであるので取りこぼしは無い
        self.assertIn("| RDF の例 | すべて | 1 | 1 | - |", self.out)
        # GHSA は期間で引くので見ない
        self.assertIn("| GHSA の例 | パッケージ | 3 | 2 | - |", self.out)

    def test_手で見るものを最後に並べる(self):
        self.assertTrue(self.out.rstrip().endswith("- 手の例（海外）"))

    def test_新しい順(self):
        s = self.section("RSS の例")
        self.assertLess(s.index("npm サプライチェーン攻撃"), s.index("React Server Components bug"))


if __name__ == "__main__":
    unittest.main()
