"""build-priority.py のテスト（#111）。

リポジトリのルートで: python3 -m unittest discover -s risk/tests
入力の例は tests/fixtures/。本物の impact-list.tsv・priority-table.md は読まない・書かない。
"""
from __future__ import annotations

import contextlib
import importlib.util
import io
import re
import shutil
import tempfile
import unittest
from unittest import mock
from pathlib import Path

HERE = Path(__file__).resolve().parent
FIX = HERE / "fixtures"

_spec = importlib.util.spec_from_file_location("build_priority", HERE.parent / "scripts" / "build-priority.py")
m = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(m)


def sections(text: str) -> dict[str, str]:
    """「## 」の見出しごとに本文を分ける。キーは見出しの先頭の番号（「1.」など）か見出しそのもの。"""
    out, key = {}, ""
    for line in text.splitlines():
        if line.startswith("## "):
            title = line[3:]
            key = title.split(" ")[0] if re.match(r"^\d+\.", title) else title
            out[key] = ""
            continue
        out[key] = out.get(key, "") + line + "\n"
    return out


def table(body: str) -> list[list[str]]:
    """Markdown の表の行（見出しと区切りを除く）。\\| は区切りにしない。"""
    rows = []
    for line in body.splitlines():
        if not line.startswith("| ") or line.startswith("| ---"):
            continue
        cells = [c.strip() for c in re.split(r"(?<!\\)\|", line.strip())[1:-1]]
        rows.append(cells)
    return rows[1:]  # 見出しの行を除く


class BaseRankTest(unittest.TestCase):
    def test_impact_mdの点数による基本ランク(self):
        cases = {
            (4, 1, 1): "SV0", (1, 4, 1): "SV0",
            (1, 3, 1): "SV1", (3, 1, 4): "SV1",
            (3, 1, 3): "SV2", (2, 2, 1): "SV2", (2, 1, 3): "SV2",
            (2, 1, 2): "SV3", (1, 2, 4): "SV3", (1, 1, 1): "SV3",
        }
        for (c, s, f), want in cases.items():
            self.assertEqual(m.base_rank(c, s, f), want, (c, s, f))

    def test_重いほうをとる(self):
        self.assertEqual(m.heavier("SV2", "SV0"), "SV0")
        self.assertEqual(m.heavier("SV1", "SV3"), "SV1")

    def test_priority_mdの表(self):
        # 総合ランク × 起きやすさ（4 → 1）
        self.assertEqual(m.MATRIX["SV0"], ["R1", "R1", "R1", "R2"])
        self.assertEqual(m.MATRIX["SV3"], ["R3", "R3", "R4", "R4"])
        self.assertEqual(m.R_TO_P, {"R1": "P1", "R2": "P2", "R3": "P3", "R4": "P3"})


class LoadRowsTest(unittest.TestCase):
    def setUp(self):
        self.rows = {r["行ID"]: r for r in m.load_rows(FIX / "app/impact-list.tsv")}

    def test_総合ランクとリスク優先度(self):
        got = {k: (r["_base"], r["_total"], r["_risk"]) for k, r in self.rows.items()}
        self.assertEqual(got, {
            "IMP-001": ("SV0", "SV0", "R1"),  # 起きやすさ 3
            "IMP-002": ("SV3", "SV3", "R3"),  # 起きやすさ 4
            "IMP-003": ("SV1", "SV1", "R2"),  # ① 3 × ③ 4、起きやすさ 2
            "IMP-004": ("SV2", "SV2", "R4"),  # 起きやすさ 1
            "IMP-005": ("SV3", "SV1", "R3"),  # SV1 に引き上げ、起きやすさ 1
        })

    def test_ケースIDはカンマで分けて空白を除く(self):
        self.assertEqual(self.rows["IMP-005"]["_cases"], ["AUTH-004", "AUTH-005"])
        self.assertEqual(self.rows["IMP-004"]["_cases"], [])


class LoadRowsErrorTest(unittest.TestCase):
    """入力の誤りは、表を作らずに止める。"""

    def broken(self, col: str, value: str, row: int = 1) -> str:
        lines = (FIX / "app/impact-list.tsv").read_text(encoding="utf-8").splitlines()
        cells = lines[row].split("\t")
        cells[m.COLUMNS.index(col)] = value
        lines[row] = "\t".join(cells)
        with tempfile.TemporaryDirectory() as d:
            p = Path(d) / "impact-list.tsv"
            p.write_text("\n".join(lines) + "\n", encoding="utf-8")
            with self.assertRaises(SystemExit) as cm:
                m.load_rows(p)
        return str(cm.exception.code)

    def test_点数の範囲外(self):
        self.assertIn("点数は 1〜4", self.broken("②影響範囲", "5"))
        self.assertIn("点数は 1〜4", self.broken("起きやすさ", "0"))

    def test_点数が数字でない(self):
        self.assertIn("点数が数字でない", self.broken("①クリティカル度", "高"))

    def test_引き上げの値と理由(self):
        self.assertIn("引き上げは空・SV0・SV1", self.broken("引き上げ", "SV2"))
        self.assertIn("引き上げたのに理由が無い", self.broken("ランク引き上げの理由", ""))

    def test_行の種類_根拠_ケースIDの形式_重複(self):
        self.assertIn("行の種類が不正", self.broken("行の種類", "その他"))
        self.assertIn("起きやすさの根拠が無い", self.broken("起きやすさの根拠", " "))
        self.assertIn("ケースID の形式が不正", self.broken("ケースID", "auth-1"))
        self.assertIn("行ID が重複", self.broken("行ID", "IMP-002"))

    def test_列が違う(self):
        with tempfile.TemporaryDirectory() as d:
            p = Path(d) / "impact-list.tsv"
            p.write_text("行ID\tプロダクト\n", encoding="utf-8")
            with self.assertRaises(SystemExit) as cm:
                m.load_rows(p)
        self.assertIn("列が違う", str(cm.exception.code))


class LoadAcceptedTest(unittest.TestCase):
    def write(self, body: str) -> Path:
        d = Path(tempfile.mkdtemp())
        self.addCleanup(shutil.rmtree, d)
        p = d / "accepted-diffs.tsv"
        p.write_text("\t".join(m.ACCEPTED_COLUMNS) + "\n" + body, encoding="utf-8")
        return p

    def test_無ければ空(self):
        self.assertEqual(m.load_accepted(FIX / "app/無い.tsv"), {})

    def test_読める(self):
        a = m.load_accepted(FIX / "app/accepted-diffs.tsv")
        self.assertEqual(sorted(a), ["AUTH-001", "AUTH-003", "AUTH-004", "ZZZ-001"])

    def test_誤りは止める(self):
        bad = {
            "AUTH-001\tP1\tP1\t理由\t2026-12-01\n": "食い違っていない",
            "AUTH-001\tP4\tP1\t理由\t2026-12-01\n": "P1〜P3",
            "AUTH-001\tP1\tP2\t理由\t12/01\n": "YYYY-MM-DD",
            "AUTH-001\tP1\tP2\t \t2026-12-01\n": "理由が無い",
            "AUTH-1\tP1\tP2\t理由\t2026-12-01\n": "ケースID の形式",
            "AUTH-001\tP1\tP2\t理由\n": "列の数",
            "AUTH-001\tP1\tP2\t理由\t2026-12-01\nAUTH-001\tP1\tP2\t理由\t2026-12-01\n": "重複",
        }
        for body, want in bad.items():
            with self.assertRaises(SystemExit, msg=body) as cm:
                m.load_accepted(self.write(body))
            self.assertIn(want, str(cm.exception.code), body)


class BuildTest(unittest.TestCase):
    def setUp(self):
        self.rows = m.load_rows(FIX / "app/impact-list.tsv")
        self.registry = m.load_registry(FIX / "registry")
        self.ledger = m.load_ledger(FIX / "ledger.csv")
        self.accepted = m.load_accepted(FIX / "app/accepted-diffs.tsv")
        self.text = m.build(self.rows, self.registry, self.ledger, "ledger.csv", self.accepted)
        self.s = sections(self.text)

    def test_1章はリスク優先度_起きやすさの順(self):
        ids = [r[0] for r in table(self.s["1."])]
        self.assertEqual(ids, ["IMP-001", "IMP-003", "IMP-002", "IMP-005", "IMP-004"])

    def test_縦棒をエスケープして列がずれない(self):
        for r in table(self.s["1."]):
            self.assertEqual(len(r), 10, r)
        self.assertIn("IMP-001 の故障\\|縦棒入り", self.s["1."])

    def test_2章はケースIDの無い行(self):
        self.assertEqual([r[0] for r in table(self.s["2."])], ["IMP-004"])

    def test_3章の自動化の候補は実装済と対象外を除く(self):
        # AUTH-001 は実装済、AUTH-003 は対象外、AUTH-004・005 は R3
        self.assertEqual([r[:2] for r in table(self.s["3."])], [["AUTH-002", "R1"]])

    def test_4章はケースごとに当たる行のうち最も高いもの(self):
        got = {r[0]: (r[1], r[2], r[4]) for r in table(self.s["4."])}
        self.assertEqual(got, {
            "AUTH-001": ("R1", "P1", "実装済"),
            "AUTH-002": ("R1", "P1", "未着手"),  # IMP-001（R1）と IMP-002（R3）
            "AUTH-003": ("R2", "P2", "対象外"),
            "AUTH-004": ("R3", "P3", "未登録"),
            "AUTH-005": ("R3", "P3", "保留"),
        })

    def test_5章の見直しの一覧(self):
        body = self.s["5."]
        main_table = body.split("### ")[0]
        self.assertEqual([r[0] for r in table(main_table)], ["AUTH-002", "AUTH-004"])
        # AUTH-004 は残すと決めたあとに台帳が変わったので、前の決定を添えて戻す
        self.assertIn("もう一度決める: AUTH-004", body)
        self.assertIn("台帳 P2 / 目安 P3（2026-12-01）", main_table)

    def test_5章の残すと決めたもの_古い行_どの行にも当たらないケース(self):
        sub = {part.split("\n", 1)[0]: part for part in self.s["5."].split("### ")[1:]}
        kept = sub["食い違いのまま残すと決めたもの"]
        self.assertEqual([r[0] for r in table(kept)], ["AUTH-003"])
        self.assertIn("台帳か影響度リストに無いケース ID（打ち間違いか、ケースが消えた）: ZZZ-001", kept)
        self.assertIn("もう食い違っていないもの（行を消してよい）: AUTH-001", kept)
        # 【廃止】と review=drop は出さない
        self.assertIn("AUTH-009（どの行にも当たらない）", sub["どの行にも当たらないケース"])
        self.assertNotIn("AUTH-008", sub["どの行にも当たらないケース"])
        self.assertNotIn("AUTH-010", sub["どの行にも当たらないケース"])
        self.assertNotIn("台帳に無いケース ID", sub)

    def test_判断が必要な行(self):
        self.assertEqual([r[:2] for r in table(self.s["判断が必要な行"])], [["IMP-005", "R3"]])

    def test_台帳を渡さなければ5章を出さない(self):
        s = sections(m.build(self.rows, self.registry, None, ""))
        self.assertNotIn("5.", s)
        self.assertIn("4.", s)


class MainTest(unittest.TestCase):
    def test_tmpにコピーしたディレクトリに表を書く(self):
        with tempfile.TemporaryDirectory() as d:
            app = Path(d) / "app"
            shutil.copytree(FIX / "app", app)
            argv = ["build-priority.py", str(app), "--registry", str(FIX / "registry"), "--ledger", str(FIX / "ledger.csv")]
            out = io.StringIO()
            with mock.patch("sys.argv", argv), contextlib.redirect_stdout(out):
                m.main()
            text = (app / "priority-table.md").read_text(encoding="utf-8")
        self.assertIn("wrote", out.getvalue())
        self.assertTrue(text.startswith("# リスク優先度の表（生成物）"))
        self.assertIn("## 5. 見直しの一覧", text)


if __name__ == "__main__":
    unittest.main()
