"""fetch-security-news.py のテスト（#126）。

リポジトリのルートで: python3 -m unittest discover -s insights/security/tests
ネットワークには接続しない（取ってくる関数を、tests/fixtures/ のファイルを返す関数に差し替える）。
"""
from __future__ import annotations

import importlib.util
import sys
import unittest
import urllib.error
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
        assert "ecosystem=npm" in url and "published=2026-12-01..2026-12-31" in url, url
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
            ["RDF の例", "RSS の例", "URL で絞る例", "Atom の例", "KEV の例", "GHSA の例", "壊れた例"],
        )
        self.assertEqual([s.name for s in cfg.manual], ["手の例"])
        self.assertEqual(cfg.sources[0].feed, "https://example.jp/rss.rdf")
        self.assertEqual(cfg.sources[0].region, "日本")
        self.assertEqual(cfg.sources[5].feed, "npm")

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
        (it,) = m.parse_atom((FIX / "feed.atom").read_bytes())
        self.assertEqual(it.url, "https://example.com/atom/1")
        self.assertEqual(it.published.date(), date(2026, 12, 5))

    def test_kev(self):
        items = m.parse_kev((FIX / "kev.json").read_bytes())
        self.assertTrue(items[0].title.startswith("CVE-2025-29927 Vercel Next.js"))
        self.assertEqual(items[0].url, "https://nvd.nist.gov/vuln/detail/CVE-2025-29927")

    def test_ghsa(self):
        items = m.parse_ghsa((FIX / "ghsa-page1.json").read_bytes())
        self.assertEqual(items[0].packages, ["next"])
        self.assertEqual(items[0].title, "Next.js: cache poisoning（GHSA-aaaa-bbbb-cccc、CVE-2026-1111）")
        self.assertEqual(items[1].title, "next-mdx: XSS（GHSA-dddd-eeee-ffff）")

    def test_next_link(self):
        self.assertEqual(m.next_link(f'<{PAGE2}>; rel="next", <https://x/last>; rel="last"'), PAGE2)
        self.assertIsNone(m.next_link('<https://x/1>; rel="prev"'))
        self.assertIsNone(m.next_link(""))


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
        self.assertIn("### Atom の例", self.out)

    def test_期間の始まりまでさかのぼれないフィードは取りこぼしありにする(self):
        # feed.atom はいちばん古いものが 2026-12-05 なので、12-01 からの期間では取りこぼしがある
        self.assertIn("| Atom の例 | すべて | 1 | 1 | あり（2026-12-05 より前） |", self.out)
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
