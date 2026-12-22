"""build-staging-issues.py のテスト（#111）。

リポジトリのルートで: python3 -m unittest discover -s dashboards/tests
gh は呼ばない（main の fetch を、tests/fixtures/issues.json を返す関数に差し替える）。
"""
from __future__ import annotations

import contextlib
import importlib.util
import io
import json
import subprocess
import tempfile
import unittest
from datetime import datetime, timezone
from pathlib import Path

HERE = Path(__file__).resolve().parent
FIX = HERE / "fixtures"
NOW = datetime(2026, 12, 22, 0, 0, tzinfo=timezone.utc)


def load(name: str):
    path = HERE.parent / "scripts" / f"{name}.py"
    spec = importlib.util.spec_from_file_location(name.replace("-", "_"), path)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


m = load("build-staging-issues")


def issues() -> list[dict]:
    return json.loads((FIX / "issues.json").read_text(encoding="utf-8"))


class BuildRowsTest(unittest.TestCase):
    def setUp(self):
        self.rows = m.build_rows(
            issues(), m.registry_ids(FIX / "registry"), m.read_risk(FIX / "priority-table.md"),
            m.read_ledger(FIX / "ledger.csv"), "found-in-stg", NOW,
        )
        self.by_no = {r["number"]: r for r in self.rows}

    def test_番号の順に1件1行(self):
        self.assertEqual([r["number"] for r in self.rows], [5, 7, 10])

    def test_タイトル_本文_コメントからregistryにあるケースIDだけを拾う(self):
        # タイトルの AUTH-003、本文の AUTH-001。ZZZ-001 は registry に無い
        self.assertEqual(self.by_no[10]["cases"], "AUTH-001 AUTH-003")
        self.assertEqual(self.by_no[7]["cases"], "")

    def test_優先度とリスクはケースのうちいちばん高いもの(self):
        # AUTH-001（P1・R1）と AUTH-003（P2・R2）→ P1・R1。P1 を見落とさない
        self.assertEqual((self.by_no[10]["priority"], self.by_no[10]["risk"]), ("P1", "R1"))
        self.assertEqual((self.by_no[5]["priority"], self.by_no[5]["risk"]), ("P3", "R3"))
        self.assertEqual((self.by_no[7]["priority"], self.by_no[7]["risk"]), ("", ""))

    def test_blockerラベルがあればtrue(self):
        self.assertIs(self.by_no[10]["blocker"], True)
        self.assertIs(self.by_no[5]["blocker"], False)
        self.assertIs(self.by_no[7]["blocker"], False)

    def test_集めたラベルはlabelsに入れない(self):
        self.assertEqual(self.by_no[10]["labels"], "blocker bug")
        self.assertEqual(self.by_no[5]["labels"], "")

    def test_状態と閉じるまでの時間(self):
        self.assertEqual(self.by_no[10]["state"], "open")
        self.assertEqual(self.by_no[5]["state"], "closed")
        self.assertEqual(self.by_no[5]["state_reason"], "completed")
        self.assertEqual(self.by_no[5]["hours_open"], 60.0)  # 12-01 00:00 → 12-03 12:00
        self.assertEqual(self.by_no[10]["hours_open"], 48.0)  # 開いているものは NOW まで
        self.assertEqual(self.by_no[10]["closed_at"], "")

    def test_直したPR(self):
        self.assertEqual(self.by_no[5]["fix_prs"], "#12 #13")
        self.assertEqual(self.by_no[7]["fix_prs"], "")

    def test_台帳が無ければ優先度は空でリスクは出す(self):
        rows = m.build_rows(issues(), m.registry_ids(FIX / "registry"), m.read_risk(FIX / "priority-table.md"),
                            m.read_ledger(None), "found-in-stg", NOW)
        r = {x["number"]: x for x in rows}[10]
        self.assertEqual((r["priority"], r["risk"]), ("", "R1"))


class MainTest(unittest.TestCase):
    def run_main(self, argv, fetch):
        out, err = io.StringIO(), io.StringIO()
        with contextlib.redirect_stdout(out), contextlib.redirect_stderr(err):
            code = m.main(argv, fetch=fetch)
        return code, out.getvalue(), err.getvalue()

    def args(self, *extra):
        return ["--registry", str(FIX / "registry"), "--risk", str(FIX / "priority-table.md"),
                "--ledger", str(FIX / "ledger.csv"), *extra]

    def test_fetchにリポジトリとラベルを渡し_JSONを出す(self):
        calls = []

        def fake(repo, label):
            calls.append((repo, label))
            return issues()

        code, out, _ = self.run_main(self.args("--label", "blocker", "--repo", "example/app"), fake)
        self.assertEqual(code, 0)
        self.assertEqual(calls, [("example/app", "blocker")])
        data = json.loads(out)
        self.assertEqual([r["number"] for r in data["rows"]], [5, 7, 10])
        # --label blocker のときは blocker を labels から外す
        self.assertEqual({r["number"]: r["labels"] for r in data["rows"]}[10], "found-in-stg bug")

    def test_ghが失敗したら止める(self):
        def fail(repo, label):
            raise subprocess.CalledProcessError(1, ["gh"])

        code, out, err = self.run_main(self.args(), fail)
        self.assertEqual(code, 1)
        self.assertEqual(out, "")
        self.assertIn("gh で Issue を読めなかった", err)

    def test_registryが読めなければghを呼ばずに止める(self):
        def never(repo, label):
            raise AssertionError("呼ばれないはず")

        with tempfile.TemporaryDirectory() as d:
            code, _, err = self.run_main(["--registry", d], never)
        self.assertEqual(code, 1)
        self.assertIn("registry", err)

    def test_上限に達したら警告する(self):
        many = [dict(issues()[1], number=n) for n in range(m.ISSUE_LIMIT)]
        code, _, err = self.run_main(self.args(), lambda repo, label: many)
        self.assertEqual(code, 0)
        self.assertIn("漏れている可能性", err)


if __name__ == "__main__":
    unittest.main()
