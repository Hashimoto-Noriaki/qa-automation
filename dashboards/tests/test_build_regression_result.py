"""build-regression-result.py のテスト（#111）。

リポジトリのルートで: python3 -m unittest discover -s dashboards/tests
入力の例は tests/fixtures/。アプリにも GitHub にも接続しない。
"""
from __future__ import annotations

import contextlib
import importlib.util
import io
import json
import tempfile
import unittest
from pathlib import Path

HERE = Path(__file__).resolve().parent
FIX = HERE / "fixtures"


def load(name: str):
    path = HERE.parent / "scripts" / f"{name}.py"
    spec = importlib.util.spec_from_file_location(name.replace("-", "_"), path)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


m = load("build-regression-result")


class ReadResultsTest(unittest.TestCase):
    def setUp(self):
        self.cases, self.stats = m.read_results(FIX / "results.json")

    def test_1つのケースに複数のテストがあれば_いちばん悪い結果をとる(self):
        # AUTH-001 は passed と failed の 2 本 → failed
        self.assertEqual(self.cases["AUTH-001"]["result"], "failed")
        self.assertEqual(self.cases["AUTH-001"]["tests"], 2)
        # 時間は全部のテスト・全部のリトライを足す
        self.assertEqual(self.cases["AUTH-001"]["duration_ms"], 1000 + 500 + 700)

    def test_Playwrightの状態を結果に読み替える(self):
        self.assertEqual(self.cases["AUTH-002"]["result"], "flaky")
        self.assertEqual(self.cases["AUTH-003"]["result"], "passed")
        self.assertEqual(self.cases["AUTH-005"]["result"], "skipped")

    def test_入れ子のsuiteでも親のファイル名を引き継ぐ(self):
        self.assertEqual(self.cases["AUTH-002"]["spec"], "tests/smoke/auth.spec.ts")

    def test_IDの無いテストは数えない(self):
        self.assertEqual(sorted(self.cases), ["ART-999", "AUTH-001", "AUTH-002", "AUTH-003", "AUTH-005"])

    def test_悪い順(self):
        # failed が passed・flaky・skipped に上書きされないこと
        for first in ["passed", "flaky", "skipped"]:
            report = {"suites": [{"file": "a.spec.ts", "specs": [
                {"title": "[X-001] a", "tests": [{"status": {"passed": "expected", "flaky": "flaky", "skipped": "skipped"}[first]}]},
                {"title": "[X-001] b", "tests": [{"status": "unexpected"}]},
                {"title": "[X-001] c", "tests": [{"status": "expected"}]},
            ]}]}
            with tempfile.TemporaryDirectory() as d:
                p = Path(d) / "r.json"
                p.write_text(json.dumps(report), encoding="utf-8")
                cases, _ = m.read_results(p)
            self.assertEqual(cases["X-001"]["result"], "failed", first)


class ListOutputTest(unittest.TestCase):
    """--list で上書きされた結果を読んだら止める（#120）。"""

    def test_一覧だけの結果は読まない(self):
        with self.assertRaises(m.ListOutputError):
            m.read_results(FIX / "results-list-only.json")

    def test_実際に流して全件skippedになった結果は読む(self):
        # 流して skipped になったテストには results が 1 件ある（静的な test.skip でも同じ）
        report = json.loads((FIX / "results-list-only.json").read_text(encoding="utf-8"))
        for top in report["suites"]:
            for spec in top["specs"]:
                spec["tests"][0]["results"] = [{"status": "skipped", "duration": 0}]
        self.assertFalse(m.is_list_output(report))

    def test_ふつうの結果とテストが0件の結果は一覧扱いしない(self):
        self.assertFalse(m.is_list_output(json.loads((FIX / "results.json").read_text(encoding="utf-8"))))
        self.assertFalse(m.is_list_output({"suites": []}))


class ReadInputsTest(unittest.TestCase):
    def test_registryの状態とファイル(self):
        reg = m.read_registry(FIX / "registry")
        self.assertEqual(reg["AUTH-001"], {"status": "実装済", "file": "tests/smoke/auth.spec.ts"})
        self.assertEqual(reg["AUTH-010"], {"status": "対象外", "file": ""})

    def test_リスク優先度は4章だけを読む(self):
        risk = m.read_risk(FIX / "priority-table.md")
        self.assertEqual(risk["AUTH-003"], "R2")  # 3 章の R1 ではない
        self.assertNotIn("AUTH-004", risk)  # 5 章は読まない

    def test_台帳はIDの行だけ(self):
        ids = [r["id"] for r in m.read_ledger(FIX / "ledger.csv")]
        self.assertEqual(ids, ["AUTH-001", "AUTH-002", "AUTH-003", "AUTH-004", "AUTH-005", "AUTH-010"])


class BuildRowsTest(unittest.TestCase):
    def setUp(self):
        results, _ = m.read_results(FIX / "results.json")
        self.rows = m.build_rows(
            m.read_ledger(FIX / "ledger.csv"), results, m.read_registry(FIX / "registry"),
            m.read_risk(FIX / "priority-table.md"), "stg", "2026-12-20T01:00:00.000Z",
        )
        self.by_id = {r["id"]: r for r in self.rows}

    def test_台帳のケースごとの結果(self):
        got = {r["id"]: r["result"] for r in self.rows}
        self.assertEqual(got, {
            "AUTH-001": "failed",
            "AUTH-002": "flaky",
            "AUTH-003": "passed",
            "AUTH-004": "not_run",  # registry では実装済だが流れていない
            "AUTH-005": "skipped",
            "AUTH-010": "manual",  # registry で対象外
            "ART-999": "passed",
        })

    def test_NGをpassedと数えない(self):
        self.assertNotEqual(self.by_id["AUTH-001"]["result"], "passed")

    def test_流していないケースを落とさない(self):
        # 台帳の全ケースが行になる
        self.assertTrue({"AUTH-004", "AUTH-010"} <= set(self.by_id))

    def test_台帳に無いケースは後ろに足す(self):
        self.assertEqual(self.rows[-1]["id"], "ART-999")
        self.assertEqual(self.rows[-1]["title"], "（台帳に無い）")
        self.assertEqual(self.rows[-1]["priority"], "")
        self.assertEqual(self.rows[-1]["registry"], "未登録")

    def test_台帳とリスクと環境の列(self):
        r = self.by_id["AUTH-001"]
        self.assertEqual((r["priority"], r["risk"], r["env"], r["run_at"]), ("P1", "R1", "stg", "2026-12-20T01:00:00.000Z"))
        self.assertEqual(r["duration_s"], 2.2)
        self.assertIsNone(self.by_id["AUTH-004"]["duration_s"])
        # 結果が無いケースのファイルは registry から
        self.assertEqual(self.by_id["AUTH-004"]["spec"], "tests/regression/signup.spec.ts")


class MainTest(unittest.TestCase):
    def run_main(self, *argv):
        out, err = io.StringIO(), io.StringIO()
        with contextlib.redirect_stdout(out), contextlib.redirect_stderr(err):
            code = m.main(list(argv))
        return code, out.getvalue(), err.getvalue()

    def base_args(self, **over):
        args = {
            "--results": FIX / "results.json", "--ledger": FIX / "ledger.csv",
            "--registry": FIX / "registry", "--risk": FIX / "priority-table.md", "--env": "stg",
        }
        args.update(over)
        return [x for k, v in args.items() for x in (k, str(v))]

    def test_JSONを出し_not_runと古い結果を警告する(self):
        code, out, err = self.run_main(*self.base_args())
        self.assertEqual(code, 0)
        data = json.loads(out)
        self.assertEqual(len(data["rows"]), 7)
        self.assertIn("not_run が 1 件", err)
        self.assertIn("24 時間より古い", err)

    def test_一覧だけの結果なら止める(self):
        code, out, err = self.run_main(*self.base_args(**{"--results": FIX / "results-list-only.json"}))
        self.assertEqual(code, 1)
        self.assertEqual(out, "")
        self.assertIn("テストの一覧だけ", err)

    def test_台帳が読めなければ止める(self):
        with tempfile.TemporaryDirectory() as d:
            p = Path(d) / "ledger.csv"
            p.write_text("ID,title\nAUTH-001,x\n", encoding="utf-8")  # 列名が違う
            code, out, err = self.run_main(*self.base_args(**{"--ledger": p}))
        self.assertEqual(code, 1)
        self.assertEqual(out, "")
        self.assertIn("台帳の CSV", err)

    def test_registryが読めなければ止める(self):
        with tempfile.TemporaryDirectory() as d:
            code, out, err = self.run_main(*self.base_args(**{"--registry": d}))
        self.assertEqual(code, 1)
        self.assertIn("registry", err)


if __name__ == "__main__":
    unittest.main()
