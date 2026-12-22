#!/usr/bin/env python3
"""Playwright の結果を台帳・registry・リスク優先度と突き合わせ、ダッシュボード
（regression-result）に載せる JSON を作る。

使い方（リポジトリのルートで実行。手順は dashboards/README.md）:

    python3 dashboards/scripts/build-regression-result.py \
        --ledger ~/Downloads/regression-test-cases-YYYYMMDD.csv \
        --env stg [--app-commit <アプリの commit>] \
        > dashboards/out/regression-result.json

- 既定では e2e/playwright-next-article-share-app の reports/results.json（Playwright の json reporter の出力）と
  test-management/ を読む。別のプロジェクトは --results・--registry・--risk で渡す。

- 行は台帳のケース 1 件につき 1 行。台帳に無いケース ID のテストも行にする（台帳の列は空）。
- result: passed / failed / flaky / skipped / not_run（自動だが今回流れていない）/ manual（registry で対象外）
- 1 つのケースに複数のテストがあれば、いちばん悪い結果をケースの結果にする。
- リスク優先度は risk/<アプリ>/priority-table.md の 4 章、registry の状態は
  test-management/*/TEST_CASE_ID_REGISTRY.md から読む。どちらも手で直さず、元を直す。
- 標準ライブラリだけを使う。
"""
from __future__ import annotations

import argparse
import csv
import json
import re
import subprocess
import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path

HERE = Path(__file__).resolve().parent
REPO = HERE.parent.parent
PROJECT = REPO / "e2e/playwright-next-article-share-app"
CASE_IN_TITLE = re.compile(r"\[([A-Z]+-\d{3})\]")
TABLE_ROW = re.compile(r"^\|(.+)\|\s*$")
# 悪いほうが先
ORDER = ["failed", "flaky", "skipped", "passed"]


def cells(line: str) -> list[str]:
    m = TABLE_ROW.match(line)
    return [c.strip() for c in m.group(1).split("|")] if m else []


def read_registry(root: Path) -> dict[str, dict]:
    out = {}
    for path in sorted(root.glob("*/TEST_CASE_ID_REGISTRY.md")):
        for line in path.read_text(encoding="utf-8").splitlines():
            c = cells(line)
            if len(c) >= 4 and re.fullmatch(r"[A-Z]+-\d{3}", c[1]):
                out[c[1]] = {"status": c[2], "file": c[3].strip("`") if c[3] != "-" else ""}
    return out


def read_risk(path: Path) -> dict[str, str]:
    out, in_section = {}, False
    for line in path.read_text(encoding="utf-8").splitlines():
        if line.startswith("## "):
            in_section = line.startswith("## 4.")
            continue
        c = cells(line)
        if in_section and len(c) >= 2 and re.fullmatch(r"[A-Z]+-\d{3}", c[0]):
            out[c[0]] = c[1]
    return out


def read_ledger(path: Path) -> list[dict]:
    with path.open(encoding="utf-8-sig", newline="") as f:
        return [r for r in csv.DictReader(f) if re.fullmatch(r"[A-Z]+-\d{3}", r.get("id", ""))]


def walk(suite: dict, file: str = ""):
    file = suite.get("file", file)
    for spec in suite.get("specs", []):
        yield spec, spec.get("file", file)
    for child in suite.get("suites", []):
        yield from walk(child, file)


def test_outcome(test: dict) -> str:
    status = test.get("status")  # expected / unexpected / flaky / skipped
    if status == "skipped":
        return "skipped"
    if status == "flaky":
        return "flaky"
    if status == "unexpected":
        return "failed"
    return "passed"


class ListOutputError(ValueError):
    """テストを流さずに一覧だけを出した結果（npx playwright test --list）を読んだ。"""


def is_list_output(report: dict) -> bool:
    """--list で作られた結果か。全件 skipped で、どのテストにも実行の記録（results）が無い。

    --list でも設定の json reporter が動き、reports/results.json をこの中身で上書きする（#120）。
    実際に流して skipped になったテストには results が 1 件以上あるので、本当に流した結果とは区別できる。
    """
    tests = [t for top in report.get("suites", []) for spec, _ in walk(top) for t in spec.get("tests", [])]
    return bool(tests) and all(t.get("status") == "skipped" and not t.get("results") for t in tests)


def read_results(path: Path) -> tuple[dict[str, dict], dict]:
    report = json.loads(path.read_text(encoding="utf-8"))
    if is_list_output(report):
        raise ListOutputError(str(path))
    cases: dict[str, dict] = {}
    for top in report.get("suites", []):
        for spec, file in walk(top):
            m = CASE_IN_TITLE.search(spec["title"])
            if not m:
                continue
            for test in spec.get("tests", []):
                outcome = test_outcome(test)
                duration = sum(r.get("duration", 0) for r in test.get("results", []))
                c = cases.setdefault(m.group(1), {"result": outcome, "duration_ms": 0, "tests": 0, "spec": file})
                if ORDER.index(outcome) < ORDER.index(c["result"]):
                    c["result"] = outcome
                c["duration_ms"] += duration
                c["tests"] += 1
    return cases, report.get("stats", {})


def build_rows(ledger: list[dict], results: dict[str, dict], registry: dict[str, dict],
               risk: dict[str, str], env: str, run_at: str) -> list[dict]:
    """台帳のケース 1 件につき 1 行。台帳に無いケース ID のテストは後ろに足す。"""
    rows = []
    seen = set()
    for r in ledger:
        cid = r["id"]
        seen.add(cid)
        reg = registry.get(cid, {})
        res = results.get(cid)
        if res:
            result = res["result"]
        elif reg.get("status") == "対象外":
            result = "manual"
        else:
            result = "not_run"
        rows.append({
            "id": cid, "area": r.get("area", ""), "title": r.get("title", ""),
            "priority": r.get("priority", ""), "risk": risk.get(cid, ""),
            "stg": r.get("stg", ""), "registry": reg.get("status", "未登録"),
            "result": result,
            "duration_s": round(res["duration_ms"] / 1000, 1) if res else None,
            "spec": (res or {}).get("spec") or reg.get("file", ""),
            "env": env, "run_at": run_at,
        })
    for cid, res in sorted(results.items()):
        if cid in seen:
            continue
        reg = registry.get(cid, {})
        rows.append({
            "id": cid, "area": "", "title": "（台帳に無い）", "priority": "", "risk": risk.get(cid, ""),
            "stg": "", "registry": reg.get("status", "未登録"), "result": res["result"],
            "duration_s": round(res["duration_ms"] / 1000, 1), "spec": res["spec"],
            "env": env, "run_at": run_at,
        })
    return rows


def git_commit() -> str:
    try:
        return subprocess.run(["git", "rev-parse", "--short", "HEAD"], cwd=REPO,
                              capture_output=True, text=True, check=True).stdout.strip()
    except (OSError, subprocess.CalledProcessError):
        return ""


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--results", type=Path, default=PROJECT / "reports/results.json")
    ap.add_argument("--ledger", type=Path, required=True)
    ap.add_argument("--registry", type=Path, default=PROJECT / "test-management")
    ap.add_argument("--risk", type=Path, default=REPO / "risk/next-article-share-app/priority-table.md")
    ap.add_argument("--env", required=True, choices=["local", "stg", "prod"])
    ap.add_argument("--app-commit", default="")
    a = ap.parse_args(argv)

    try:
        results, stats = read_results(a.results)
    except ListOutputError:
        print("エラー: 結果がテストの一覧だけになっている（全件 skipped で、どのテストも流れていない）: " + str(a.results)
              + "\n  --list（check.sh の古い版を含む）で上書きされた可能性がある。ステージングで全件を流し直してから作る", file=sys.stderr)
        return 1
    registry = read_registry(a.registry)
    risk = read_risk(a.risk)
    ledger = read_ledger(a.ledger)

    # 列名や表の形が変わると黙って 0 件になるので、読めなかったら止める
    if not ledger:
        print("エラー: 台帳の CSV からケースを 1 件も読めなかった（列 id が無い？）: " + str(a.ledger), file=sys.stderr)
        return 1
    if not registry:
        print("エラー: registry からケース ID を 1 件も読めなかった（表の列が変わった？）: " + str(a.registry), file=sys.stderr)
        return 1

    run_at = stats.get("startTime", "")
    try:
        started = datetime.fromisoformat(run_at.replace("Z", "+00:00"))
        if datetime.now(timezone.utc) - started > timedelta(hours=24):
            print(f"警告: 結果が 24 時間より古い（実行開始 {run_at}）。古い results.json ではないか確認する", file=sys.stderr)
    except ValueError:
        print("警告: 結果に実行開始の日時が無い", file=sys.stderr)
    rows = build_rows(ledger, results, registry, risk, a.env, run_at)

    not_run = sum(1 for r in rows if r["result"] == "not_run")
    if not_run:
        print(f"警告: not_run が {not_run} 件。全件を流した結果でないと、流していない自動のケースも not_run になる"
              "（@smoke だけ・-g で絞った実行の結果を渡していないか確認する）", file=sys.stderr)

    meta = [
        {"label": "環境", "value": a.env},
        {"label": "実行開始", "value": run_at},
        {"label": "所要時間（秒）", "value": round(stats.get("duration", 0) / 1000, 1)},
        {"label": "Playwright の集計", "value": json.dumps({k: stats.get(k) for k in ("expected", "unexpected", "flaky", "skipped")})},
        {"label": "アプリの commit", "value": a.app_commit or "不明"},
        {"label": "qa-automation の commit", "value": git_commit()},
        {"label": "台帳の CSV", "value": a.ledger.name},
        {"label": "build-regression-result.py", "value": Path(__file__).read_text(encoding="utf-8"),
         "type": "code", "lang": "python"},
    ]
    json.dump({"rows": rows, "meta": meta}, sys.stdout, ensure_ascii=False, indent=1)
    sys.stdout.write("\n")
    return 0


if __name__ == "__main__":
    sys.exit(main())
