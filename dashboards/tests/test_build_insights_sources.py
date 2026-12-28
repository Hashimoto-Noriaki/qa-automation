"""build-insights-sources.py のテスト（#135）。入力は tests/fixtures/insights/ の例だけを読む。"""

import datetime as dt
import importlib.util
import io
import json
import unittest
from contextlib import redirect_stdout
from pathlib import Path

HERE = Path(__file__).resolve().parent
FIXTURES = HERE / "fixtures/insights"
SCRIPT = HERE.parent / "scripts/build-insights-sources.py"

spec = importlib.util.spec_from_file_location("build_insights_sources", SCRIPT)
mod = importlib.util.module_from_spec(spec)
spec.loader.exec_module(mod)

TODAY = dt.date(2026, 12, 28)


def build(stale_months=6):
    return mod.build(FIXTURES / "sources.md", FIXTURES, TODAY, stale_months)


def by_name(data, name):
    return next(r for r in data["sources"] if r.get("name") == name)


class SourcesTest(unittest.TestCase):
    def setUp(self):
        self.data = build()

    def test_地域と種類は見出しから決まる(self):
        self.assertEqual((by_name(self.data, "JaSST")["region"], by_name(self.data, "JaSST")["kind"]), ("日本", "情報源"))
        self.assertEqual(by_name(self.data, "freee")["kind"], "会社")
        self.assertEqual((by_name(self.data, "Alan Page")["region"], by_name(self.data, "Alan Page")["kind"]), ("海外", "個人"))
        self.assertEqual(by_name(self.data, "Test Pyramid")["kind"], "定番の資料")

    def test_知らない見出しの表は読まない(self):
        self.assertNotIn("読まない", [r.get("name") for r in self.data["sources"]])

    def test_入れなかったものの表は_included_が_false(self):
        self.assertFalse(by_name(self.data, "止まった人")["included"])
        self.assertTrue(by_name(self.data, "Alan Page")["included"])
        self.assertEqual(by_name(self.data, "止まった人")["note"], "最新の記事が 2025-03")

    def test_参考の表は_reference_が_true(self):
        self.assertTrue(by_name(self.data, "専門会社")["reference"])
        self.assertFalse(by_name(self.data, "freee")["reference"])

    def test_同じ意味の列は同じフィールドにまとまる(self):
        self.assertEqual(by_name(self.data, "freee")["latest"], "2026-12-10 E2E の失敗の分類")
        self.assertEqual(by_name(self.data, "Test Pyramid")["latest"], "2012-05-01")
        self.assertEqual(by_name(self.data, "Test Pyramid")["type"], "テストの数の配分")
        self.assertEqual(by_name(self.data, "freee")["this_year"], "5 件")

    def test_URL_は発信先の列から取る(self):
        self.assertEqual(by_name(self.data, "JaSST")["url"], "https://jasst.jp/")
        self.assertIsNone(by_name(self.data, "専門会社")["url"])

    def test_確認の列から日付と印を取る(self):
        autify = by_name(self.data, "Autify のブログ")
        self.assertEqual(autify["confirmed_date"], "2026-12-28")
        self.assertEqual(autify["confirm_marks"], ["URL 変更"])
        self.assertEqual(by_name(self.data, "休んでいる")["confirm_marks"], ["未確認"])

    def test_合計は入れたものと入れなかったものを分けて数える(self):
        s = self.data["summary"]
        self.assertEqual(s["sources"], 9)
        self.assertEqual(s["excluded"], 1)


class NextReadTest(unittest.TestCase):
    def setUp(self):
        self.data = build()

    def test_本文を読んでいない行は候補(self):
        self.assertEqual(by_name(self.data, "Just Say No to More End-to-End Tests")["next_read"], ["本文を読んでいない（題・日付のみ）"])
        self.assertEqual(by_name(self.data, "専門会社")["next_read"], ["本文を読んでいない（検索のみ）"])

    def test_確認から日がたった行は候補(self):
        self.assertEqual(by_name(self.data, "古いブログ")["next_read"], ["確認から 13 か月"])

    def test_日がたったかは_stale_months_で決まる(self):
        self.assertEqual(by_name(build(stale_months=24), "古いブログ")["next_read"], [])

    def test_休止と入れなかった行は候補にしない(self):
        self.assertEqual(by_name(self.data, "休んでいる")["next_read"], [])
        self.assertEqual(by_name(self.data, "止まった人")["next_read"], [])

    def test_URL_変更だけの行は候補にしない(self):
        self.assertEqual(by_name(self.data, "Autify のブログ")["next_read"], [])

    def test_候補の件数(self):
        self.assertEqual(self.data["summary"]["next_read"], 3)


class ArticlesTest(unittest.TestCase):
    def setUp(self):
        self.data = build()
        self.articles = {a["title"]: a for a in self.data["articles"]}

    def test_月ごとのまとめの見出しを読む_README_は読まない(self):
        self.assertEqual(len(self.data["articles"]), 4)
        self.assertNotIn("読まない見出し", self.articles)
        self.assertEqual(self.data["summary"]["months"], ["2026-12"])

    def test_地域と月(self):
        a = self.articles["freee: E2E の失敗の原因を 4 つに分けた"]
        self.assertEqual((a["region"], a["month"], a["taken"]), ("日本", "2026-12", "2026-12-21"))
        self.assertEqual(self.articles["Slack: エージェントの E2E"]["region"], "海外")

    def test_出典の_URL_と分類(self):
        a = self.articles["Slack: エージェントの E2E"]
        self.assertEqual(a["url"], "https://slack.engineering/agentic-testing-where-agents-fit-in-the-e2e-testing-stack/")
        self.assertEqual(a["categories"], ["AI × QA", "事例"])

    def test_次の行動の種類と_Issue(self):
        self.assertEqual(self.articles["freee: E2E の失敗の原因を 4 つに分けた"]["next_kind"], "Issue・コメント")
        self.assertEqual(self.articles["freee: E2E の失敗の原因を 4 つに分けた"]["issues"], [58])
        self.assertEqual(self.articles["Slack: エージェントの E2E"]["next_kind"], "比べる表")
        self.assertEqual(self.articles["Slack: エージェントの E2E"]["issues"], [106])
        self.assertEqual(self.articles["風間裕也: 境界値の ON・OFF ポイント"]["next_kind"], "直す")
        self.assertEqual(self.articles["Google: 安全な既定値"]["next_kind"], "何もしない")


class ParseTest(unittest.TestCase):
    """PR #155 の CodeRabbit の指摘。"""

    def test_セルの中のエスケープしたパイプは区切りにしない(self):
        self.assertEqual(mod.split_row(r"| Alpha \| Beta | <https://a.example.com/> | 休止 |"), ["Alpha | Beta", "<https://a.example.com/>", "休止"])

    def test_パイプを含む名前でも列がずれない(self):
        text = "\n".join([
            "## 日本",
            "",
            "| 情報源 | URL | 種類 | 頻度 | なぜ見るか | 状態 | 確認 |",
            "| --- | --- | --- | --- | --- | --- | --- |",
            r"| Alpha \| Beta | <https://a.example.com/> | 技術記事 | 毎月 | メモ | 休止 | 未確認 |",
        ])
        row = mod.parse_sources(text)[0]
        self.assertEqual((row["name"], row["status"], row["confirmed_raw"]), ("Alpha | Beta", "休止", "未確認"))
        row["confirmed_date"], row["confirm_marks"] = mod.confirm_info(row["confirmed_raw"])
        self.assertEqual(mod.next_read_reasons(row, TODAY, 6), [])

    def test_山括弧の_URL_は中の閉じ括弧を残す(self):
        self.assertEqual(mod.first_url("<https://example.com/post_(QA)> （題）"), "https://example.com/post_(QA)")

    def test_裸の_URL_は対応の取れた閉じ括弧を残す(self):
        self.assertEqual(mod.first_url("見て https://example.com/post_(QA) と"), "https://example.com/post_(QA)")

    def test_Markdown_のリンクの閉じ括弧は外す(self):
        self.assertEqual(mod.first_url("[記事](https://example.com/a) を読む"), "https://example.com/a")
        self.assertEqual(mod.first_url("[記事](https://example.com/post_(QA)) を読む"), "https://example.com/post_(QA)")

    def test_全角の閉じ括弧では止まる(self):
        self.assertEqual(mod.first_url("（https://example.com/a）"), "https://example.com/a")


class MonthsBetweenTest(unittest.TestCase):
    def test_暦の月で数える(self):
        self.assertEqual(mod.months_between(dt.date(2025, 11, 1), dt.date(2026, 12, 28)), 13)
        self.assertEqual(mod.months_between(dt.date(2026, 6, 28), dt.date(2026, 12, 28)), 6)
        self.assertEqual(mod.months_between(dt.date(2026, 6, 29), dt.date(2026, 12, 28)), 5)
        self.assertEqual(mod.months_between(dt.date(2026, 12, 28), dt.date(2026, 12, 28)), 0)


class NextKindTest(unittest.TestCase):
    def test_括弧の前だけで決める(self):
        self.assertEqual(mod.next_kind("様子を見る（#106 にコメントするかを決める）"), "様子を見る")
        self.assertEqual(mod.next_kind("#106 にコメントした（所要時間も記録する）"), "Issue・コメント")
        self.assertEqual(mod.next_kind("Issue にした（[#105](https://example.com)）"), "Issue・コメント")
        self.assertEqual(mod.next_kind("運用を変える"), "直す")
        self.assertEqual(mod.next_kind("あとで考える"), "そのほか")


class FilesTest(unittest.TestCase):
    def test_平らな行と_id(self):
        data = build()
        rows = mod.flat_sources(data)
        self.assertEqual([r["id"] for r in rows[:2]], ["s001", "s002"])
        self.assertEqual(len({r["id"] for r in rows}), len(rows))
        stopped = next(r for r in rows if r["name"] == "止まった人")
        self.assertEqual(stopped["included"], "入れなかった")
        self.assertEqual(next(r for r in rows if r["name"] == "古いブログ")["next_read"], "確認から 13 か月")
        for r in rows:
            for v in r.values():
                self.assertIsInstance(v, (str, bool))

    def test_記事の分類と_Issue_は文字にする(self):
        rows = {r["title"]: r for r in mod.flat_articles(build())}
        slack = rows["Slack: エージェントの E2E"]
        self.assertEqual((slack["categories"], slack["issues"], slack["id"][0]), ("AI × QA / 事例", "#106", "a"))

    def test_2_つのファイルに_rows_と_meta_を書く(self):
        import tempfile

        with tempfile.TemporaryDirectory() as d:
            paths = mod.write_files(build(), Path(d))
            self.assertEqual([p.name for p in paths], ["insights-sources.json", "insights-articles.json"])
            body = json.loads(paths[1].read_text(encoding="utf-8"))
            self.assertEqual(len(body["rows"]), 4)
            labels = [m["label"] for m in body["meta"]]
            self.assertIn("build-insights-sources.py", labels)
            self.assertIn("元のファイル", labels)


class MainTest(unittest.TestCase):
    def test_JSON_を標準出力に出す(self):
        out = io.StringIO()
        with redirect_stdout(out):
            rc = mod.main(["--sources", str(FIXTURES / "sources.md"), "--months", str(FIXTURES), "--today", "2026-12-28"])
        self.assertEqual(rc, 0)
        data = json.loads(out.getvalue())
        self.assertEqual(data["generated_at"], "2026-12-28")
        self.assertEqual(data["summary"]["articles"], 4)


if __name__ == "__main__":
    unittest.main()
