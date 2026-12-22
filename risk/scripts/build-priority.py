#!/usr/bin/env python3
"""影響度リスト（impact-list.tsv）から、リスク優先度の表（priority-table.md）を作る。

使い方（リポジトリのルートで実行）:

    python3 risk/scripts/build-priority.py risk/<アプリ> \
        --registry e2e/<プロジェクト>/test-management \
        [--ledger <台帳から書き出した CSV>]

- 総合ランク（SV0〜SV3）は risk/docs/impact.md、リスク優先度（R1〜R4）は
  risk/docs/priority.md の決まりで計算する。表の値は手で直さず、TSV の点数を直す。
- --registry: 自動化の状況の正本（TEST_CASE_ID_REGISTRY.md）を読む。
- --ledger: 台帳の「CSV で書き出す」の CSV。渡したときだけ、台帳の優先度との
  食い違い（見直しの一覧）を出す。渡さなければその章は出さない。
- risk/<アプリ>/accepted-diffs.tsv があれば、そこに書いた食い違い（人が「残す」と決めたもの）を
  見直しの一覧から分けて出す。台帳の優先度か目安が、決めたときから変わったものは見直しの一覧に戻す。
- 標準ライブラリだけを使う。入力の誤り（点数の範囲外など）があれば終了コード 1。
"""
from __future__ import annotations

import argparse
import csv
import re
import sys
from datetime import date
from pathlib import Path

COLUMNS = [
    "行ID", "プロダクト", "中分類", "具体的な機能", "故障シナリオ", "行の種類",
    "①クリティカル度", "②影響範囲", "③利用頻度", "引き上げ", "判定理由・回避策",
    "ランク引き上げの理由", "起きやすさ", "起きやすさの根拠", "ケースID", "判断が必要",
    "備考・制約", "出典",
]
ROW_KINDS = {"基本行", "細分化行", "重大故障シナリオ行", "機能追加行"}
SV = ["SV0", "SV1", "SV2", "SV3"]
# priority.md 3 章の表。キーは総合ランク、値は起きやすさ 4,3,2,1 の順
MATRIX = {
    "SV0": ["R1", "R1", "R1", "R2"],
    "SV1": ["R1", "R2", "R2", "R3"],
    "SV2": ["R2", "R2", "R3", "R4"],
    "SV3": ["R3", "R3", "R4", "R4"],
}
R_TO_P = {"R1": "P1", "R2": "P2", "R3": "P3", "R4": "P3"}
CASE_ID = re.compile(r"^[A-Z]+-\d{3}$")


def base_rank(c: int, s: int, f: int) -> str:
    """impact.md「点数による基本ランク」。当てはまる中で最も重いもの。"""
    if c == 4 or s == 4:
        return "SV0"
    if s >= 3:
        return "SV1"
    if c == 3 and f == 4:
        return "SV1"
    if c == 3:
        return "SV2"
    if c == 2 and (s == 2 or f >= 3):
        return "SV2"
    return "SV3"


def heavier(a: str, b: str) -> str:
    return a if SV.index(a) <= SV.index(b) else b


def load_rows(path: Path) -> list[dict]:
    errors: list[str] = []
    with path.open(encoding="utf-8", newline="") as fh:
        reader = csv.DictReader(fh, delimiter="\t")
        if reader.fieldnames != COLUMNS:
            sys.exit(f"{path}: 列が違う。\n  期待: {COLUMNS}\n  実際: {reader.fieldnames}")
        rows = list(reader)
    seen = set()
    for n, r in enumerate(rows, start=2):
        where = f"{path.name}:{n} {r['行ID']}"
        if r["行ID"] in seen:
            errors.append(f"{where}: 行ID が重複")
        seen.add(r["行ID"])
        if r["行の種類"] not in ROW_KINDS:
            errors.append(f"{where}: 行の種類が不正（{r['行の種類']}）")
        try:
            scores = [int(r[k]) for k in ("①クリティカル度", "②影響範囲", "③利用頻度", "起きやすさ")]
        except ValueError:
            errors.append(f"{where}: 点数が数字でない")
            continue
        if any(not 1 <= x <= 4 for x in scores):
            errors.append(f"{where}: 点数は 1〜4")
            # 範囲外の点数で表を引くと IndexError で止まる（起きやすさ 0）か、別の列を黙って引く（5）ので、計算しない
            continue
        c, s, f, lk = scores
        lift = r["引き上げ"].strip()
        if lift not in ("", "SV0", "SV1"):
            errors.append(f"{where}: 引き上げは空・SV0・SV1 のどれか")
        if lift and not r["ランク引き上げの理由"].strip():
            errors.append(f"{where}: 引き上げたのに理由が無い")
        if not r["起きやすさの根拠"].strip():
            errors.append(f"{where}: 起きやすさの根拠が無い")
        cases = [x.strip() for x in r["ケースID"].split(",") if x.strip()]
        bad = [x for x in cases if not CASE_ID.match(x)]
        if bad:
            errors.append(f"{where}: ケースID の形式が不正（{', '.join(bad)}）")
        base = base_rank(c, s, f)
        total = heavier(base, lift) if lift else base
        r.update(_base=base, _total=total, _lk=lk, _cases=cases,
                 _risk=MATRIX[total][4 - lk])
    if errors:
        sys.exit("\n".join(errors))
    return rows


def load_registry(root: Path) -> dict[str, tuple[str, str]]:
    """{ケースID: (状態, フローファイル)}"""
    out: dict[str, tuple[str, str]] = {}
    for md in sorted(root.glob("*/TEST_CASE_ID_REGISTRY.md")):
        for line in md.read_text(encoding="utf-8").splitlines():
            cells = [x.strip() for x in line.strip().strip("|").split("|")]
            if len(cells) >= 4 and CASE_ID.match(cells[1]):
                out[cells[1]] = (cells[2], cells[3].strip("`"))
    return out


def load_ledger(path: Path) -> dict[str, dict]:
    with path.open(encoding="utf-8-sig", newline="") as fh:
        return {r["id"]: r for r in csv.DictReader(fh) if r.get("id")}


ACCEPTED_COLUMNS = ["ケースID", "台帳", "目安", "理由", "決めた日"]


def load_accepted(path: Path) -> dict[str, dict]:
    """人が「食い違いのまま残す」と決めたケース。{ケースID: 行}"""
    if not path.exists():
        return {}
    with path.open(encoding="utf-8", newline="") as fh:
        reader = csv.DictReader(fh, delimiter="\t")
        if reader.fieldnames != ACCEPTED_COLUMNS:
            sys.exit(f"{path}: 列が {ACCEPTED_COLUMNS} ではない")
        out, errors = {}, []
        for i, r in enumerate(reader, start=2):
            where = f"{path.name}:{i}"
            if any(r.get(k) is None for k in ACCEPTED_COLUMNS) or None in r:
                errors.append(f"{where}: 列の数が {len(ACCEPTED_COLUMNS)} ではない")
                continue
            r = {k: v.strip() for k, v in r.items()}
            if r["台帳"] not in ("P1", "P2", "P3") or r["目安"] not in ("P1", "P2", "P3"):
                errors.append(f"{where}: 台帳・目安は P1〜P3 で書く（{r['台帳']} / {r['目安']}）")
            elif r["台帳"] == r["目安"]:
                errors.append(f"{where}: 台帳と目安が同じ（食い違っていない）")
            if not re.match(r"^\d{4}-\d{2}-\d{2}$", r["決めた日"]):
                errors.append(f"{where}: 決めた日は YYYY-MM-DD で書く（{r['決めた日']}）")
            if not CASE_ID.match(r["ケースID"]):
                errors.append(f"{where}: ケースID の形式が不正（{r['ケースID']}）")
            if not r["理由"].strip():
                errors.append(f"{where}: 理由が無い")
            if r["ケースID"] in out:
                errors.append(f"{where}: ケースID が重複している（{r['ケースID']}）")
            out[r["ケースID"]] = r
    if errors:
        sys.exit("\n".join(errors))
    return out


def md(text: str) -> str:
    return text.replace("|", "\\|").replace("\n", " ")


def build(rows, registry, ledger, ledger_name, accepted=None) -> str:
    accepted = accepted or {}
    rank = {"R1": 0, "R2": 1, "R3": 2, "R4": 3}
    by_case: dict[str, list[dict]] = {}
    for r in rows:
        for cid in r["_cases"]:
            by_case.setdefault(cid, []).append(r)

    def case_risk(cid):
        return min((r["_risk"] for r in by_case[cid]), key=rank.get)

    def state(cid):
        return registry.get(cid, ("未登録", "-"))[0]

    L = []
    L.append("# リスク優先度の表（生成物）")
    L.append("")
    L.append(f"`risk/scripts/build-priority.py` で {date.today().isoformat()} に作った。**手で直さない**（直すのは `impact-list.tsv` の点数）。")
    L.append("総合ランクは [impact.md](../docs/impact.md)、リスク優先度は [priority.md](../docs/priority.md) の決まりで計算している。")
    L.append("")
    cnt = {k: sum(1 for r in rows if r["_risk"] == k) for k in rank}
    L.append(f"- 行: {len(rows)}（R1 {cnt['R1']} / R2 {cnt['R2']} / R3 {cnt['R3']} / R4 {cnt['R4']}）")
    L.append(f"- ケース ID が 1 つも無い行（テストの穴）: {sum(1 for r in rows if not r['_cases'])}")
    L.append(f"- 判断が必要な行: {sum(1 for r in rows if r['判断が必要'].strip())}")
    L.append("")

    L.append("## 1. 行ごとのリスク優先度")
    L.append("")
    L.append("リスク優先度 → 起きやすさの高い順。")
    L.append("")
    L.append("| 行ID | 中分類 | 故障シナリオ | ①②③ | 基本 | 引き上げ | 総合 | 起きやすさ | リスク優先度 | ケースID |")
    L.append("| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |")
    for r in sorted(rows, key=lambda r: (rank[r["_risk"]], -r["_lk"], r["行ID"])):
        L.append(
            f"| {r['行ID']} | {md(r['中分類'])} | {md(r['故障シナリオ'])} | "
            f"{r['①クリティカル度']}/{r['②影響範囲']}/{r['③利用頻度']} | {r['_base']} | "
            f"{r['引き上げ'] or '-'} | {r['_total']} | {r['_lk']} | **{r['_risk']}** | "
            f"{', '.join(r['_cases']) or '**なし**'} |"
        )
    L.append("")

    L.append("## 2. テストの穴（ケース ID が無い行）")
    L.append("")
    holes = sorted((r for r in rows if not r["_cases"]), key=lambda r: (rank[r["_risk"]], -r["_lk"]))
    if holes:
        L.append("R1・R2 は、台帳にケースを足す候補の最上位（priority.md 6 章）。")
        L.append("")
        L.append("| 行ID | リスク優先度 | 故障シナリオ | 備考・制約 |")
        L.append("| --- | --- | --- | --- |")
        for r in holes:
            L.append(f"| {r['行ID']} | {r['_risk']} | {md(r['故障シナリオ'])} | {md(r['備考・制約'])} |")
    else:
        L.append("なし")
    L.append("")

    L.append("## 3. 自動化の候補（R1・R2 で registry が実装済・対象外でないケース）")
    L.append("")
    todo = [c for c in by_case if rank[case_risk(c)] <= 1 and state(c) not in ("実装済", "対象外")]
    todo.sort(key=lambda c: (rank[case_risk(c)], -max(r["_lk"] for r in by_case[c]), c))
    if todo:
        L.append("同じリスク優先度の中では起きやすさの高い順。状態は registry から読んでいる（`未登録` は registry に行が無い）。`対象外`（自動化しないと決めたもの）は載せない。")
        L.append("")
        L.append("| ケースID | リスク優先度 | 起きやすさ | registry の状態 | 当たる行 |")
        L.append("| --- | --- | --- | --- | --- |")
        for c in todo:
            L.append(f"| {c} | {case_risk(c)} | {max(r['_lk'] for r in by_case[c])} | {state(c)} | "
                     f"{', '.join(r['行ID'] for r in by_case[c])} |")
    else:
        L.append("なし")
    L.append("")

    L.append("## 4. ケースごとのリスク優先度")
    L.append("")
    L.append("ケースのリスク優先度は、当たる行のうち最も高いもの。目安は R1 → P1、R2 → P2、R3・R4 → P3。")
    L.append("")
    L.append("| ケースID | リスク優先度 | 目安の優先度 | 当たる行 | registry の状態 |")
    L.append("| --- | --- | --- | --- | --- |")
    for c in sorted(by_case):
        L.append(f"| {c} | {case_risk(c)} | {R_TO_P[case_risk(c)]} | "
                 f"{', '.join(r['行ID'] for r in by_case[c])} | {state(c)} |")
    L.append("")

    if ledger is not None:
        L.append("## 5. 見直しの一覧（台帳の優先度と目安が違うケース）")
        L.append("")
        L.append(f"台帳: `{ledger_name}` の時点。台帳の優先度が正本で、ここでは直さない。"
                 "人が「台帳を直す / 行の点数を直す / 食い違いのまま残す（理由を書く）」を決める（priority.md 4 章）。")
        L.append("")
        all_diff = [c for c in sorted(by_case) if c in ledger and ledger[c].get("priority") != R_TO_P[case_risk(c)]]
        # 人が残すと決めたときと、台帳の優先度・目安が同じものだけを「残す」に分ける
        kept = [c for c in all_diff if c in accepted
                and accepted[c]["台帳"] == ledger[c].get("priority") and accepted[c]["目安"] == R_TO_P[case_risk(c)]]
        stale = [c for c in all_diff if c in accepted and c not in kept]
        diff = [c for c in all_diff if c not in kept]
        unknown_accepted = sorted(c for c in accepted if c not in ledger or c not in by_case)
        resolved = sorted(c for c in accepted if c not in all_diff and c not in unknown_accepted)
        if diff:
            L.append("| ケースID | タイトル | 台帳 | 目安 | リスク優先度 | 当たる行 | 前に残すと決めたとき |")
            L.append("| --- | --- | --- | --- | --- | --- | --- |")
            for c in diff:
                prev = (f"台帳 {accepted[c]['台帳']} / 目安 {accepted[c]['目安']}（{accepted[c]['決めた日']}）: "
                        f"{md(accepted[c]['理由'])}") if c in stale else ""
                L.append(f"| {c} | {md(ledger[c].get('title', ''))} | {ledger[c].get('priority')} | "
                         f"{R_TO_P[case_risk(c)]} | {case_risk(c)} | {', '.join(r['行ID'] for r in by_case[c])} | {prev} |")
        else:
            L.append("なし")
        L.append("")
        if stale:
            L.append("「前に残すと決めたとき」があるものは、accepted-diffs.tsv で残すと決めたあとに台帳の優先度か目安が変わった。"
                     "もう一度決める: " + ", ".join(stale))
            L.append("")
        L.append("### 食い違いのまま残すと決めたもの")
        L.append("")
        L.append("`accepted-diffs.tsv` に人が理由を書いたもの。台帳の優先度か目安が変わったら、見直しの一覧に戻る。")
        L.append("")
        if kept:
            L.append("| ケースID | タイトル | 台帳 | 目安 | 理由 | 決めた日 |")
            L.append("| --- | --- | --- | --- | --- | --- |")
            for c in kept:
                a = accepted[c]
                L.append(f"| {c} | {md(ledger[c].get('title', ''))} | {a['台帳']} | {a['目安']} | "
                         f"{md(a['理由'])} | {a['決めた日']} |")
        else:
            L.append("なし")
        L.append("")
        if unknown_accepted:
            L.append("accepted-diffs.tsv にあるが、台帳か影響度リストに無いケース ID（打ち間違いか、ケースが消えた）: "
                     + ", ".join(unknown_accepted))
            L.append("")
        if resolved:
            L.append("accepted-diffs.tsv にあるが、もう食い違っていないもの（行を消してよい）: " + ", ".join(resolved))
            L.append("")
        missing = sorted(c for c in ledger if c not in by_case
                         and ledger[c].get("review") != "drop" and not ledger[c].get("title", "").startswith("【廃止】"))
        unknown = sorted(c for c in by_case if c not in ledger)
        L.append("### どの行にも当たらないケース")
        L.append("")
        L.append("行を足すか、既存の行のケースID に足すかを決める。当たる行が無いままでもよい（表示の確認など）。")
        L.append("")
        L.append(", ".join(f"{c}（{md(ledger[c].get('title', ''))}）" for c in missing) if missing else "なし")
        L.append("")
        if unknown:
            L.append("### 台帳に無いケース ID")
            L.append("")
            L.append(", ".join(unknown))
            L.append("")

    L.append("## 判断が必要な行")
    L.append("")
    judge = [r for r in rows if r["判断が必要"].strip()]
    if judge:
        L.append("| 行ID | リスク優先度 | 判断すること |")
        L.append("| --- | --- | --- |")
        for r in judge:
            L.append(f"| {r['行ID']} | {r['_risk']} | {md(r['判断が必要'])} |")
    else:
        L.append("なし")
    L.append("")
    return "\n".join(L)


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("app_dir", type=Path, help="risk/<アプリ>（impact-list.tsv があるディレクトリ）")
    ap.add_argument("--registry", type=Path, required=True, help="test-management のディレクトリ")
    ap.add_argument("--ledger", type=Path, help="台帳から書き出した CSV（任意）")
    a = ap.parse_args()
    rows = load_rows(a.app_dir / "impact-list.tsv")
    registry = load_registry(a.registry)
    ledger = load_ledger(a.ledger) if a.ledger else None
    out = a.app_dir / "priority-table.md"
    # 見直しの一覧（--ledger のとき）でしか使わないので、そのときだけ読む
    accepted = load_accepted(a.app_dir / "accepted-diffs.tsv") if a.ledger else {}
    out.write_text(build(rows, registry, ledger, a.ledger.name if a.ledger else "", accepted), encoding="utf-8")
    print(f"wrote {out}")


if __name__ == "__main__":
    main()
