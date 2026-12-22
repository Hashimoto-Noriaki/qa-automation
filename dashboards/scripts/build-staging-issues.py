#!/usr/bin/env python3
"""アプリの GitHub Issue のうち、ステージングで見つかった不具合（found-in-stg ラベル）を集め、
ダッシュボード（staging-issue-dashboard）に載せる JSON を作る。

使い方（リポジトリのルートで実行。手順は dashboards/README.md）:

    python3 dashboards/scripts/build-staging-issues.py \
        [--ledger ~/Downloads/regression-test-cases-YYYYMMDD.csv] \
        > dashboards/out/staging-issues.json

- Issue は gh（GitHub CLI）で読む。gh にログインしていること。
- 行は Issue 1 件につき 1 行。本文とコメントに出てくるケース ID（registry にあるものだけ）を cases に入れる。
- 関係するケースの中でいちばん高い台帳の優先度（--ledger を渡したとき）とリスク優先度を priority・risk に入れる。
- blocker: Issue に blocker ラベルがあれば true（ラベルは #75 で決める。今は無い）。
- 標準ライブラリだけを使う。
"""
from __future__ import annotations

import argparse
import csv
import json
import re
import subprocess
import sys
from datetime import datetime, timezone
from pathlib import Path

HERE = Path(__file__).resolve().parent
REPO = HERE.parent.parent
CASE_ID = re.compile(r"\b([A-Z]{2,5}-\d{3})\b")
TABLE_ROW = re.compile(r"^\|(.+)\|\s*$")
ISSUE_LIMIT = 500
FIELDS = "number,title,state,stateReason,url,labels,createdAt,closedAt,closedByPullRequestsReferences,body,comments"


def cells(line: str) -> list[str]:
    m = TABLE_ROW.match(line)
    return [c.strip() for c in m.group(1).split("|")] if m else []


def registry_ids(root: Path) -> set[str]:
    ids = set()
    for path in root.glob("*/TEST_CASE_ID_REGISTRY.md"):
        for line in path.read_text(encoding="utf-8").splitlines():
            c = cells(line)
            if len(c) >= 2 and re.fullmatch(r"[A-Z]+-\d{3}", c[1]):
                ids.add(c[1])
    return ids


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


def read_ledger(path: Path | None) -> dict[str, str]:
    if not path:
        return {}
    with path.open(encoding="utf-8-sig", newline="") as f:
        return {r["id"]: r.get("priority", "") for r in csv.DictReader(f) if re.fullmatch(r"[A-Z]+-\d{3}", r.get("id", ""))}


def gh_issues(repo: str, label: str) -> list[dict]:
    out = subprocess.run(
        ["gh", "issue", "list", "-R", repo, "--label", label, "--state", "all", "--limit", str(ISSUE_LIMIT), "--json", FIELDS],
        capture_output=True, text=True, check=True,
    ).stdout
    return json.loads(out)


def parse_time(s: str | None) -> datetime | None:
    return datetime.fromisoformat(s.replace("Z", "+00:00")) if s else None


def build_rows(issues: list[dict], known: set[str], risk: dict[str, str], priority: dict[str, str],
               label: str, now: datetime) -> list[dict]:
    """Issue 1 件につき 1 行。now は開いている Issue の hours_open の計算に使う。"""
    rows = []
    for i in sorted(issues, key=lambda x: x["number"]):
        text = "\n".join([i.get("title", ""), i.get("body") or ""] + [c.get("body") or "" for c in i.get("comments", [])])
        cases = sorted({m for m in CASE_ID.findall(text) if m in known})
        prios = sorted(p for p in (priority.get(c, "") for c in cases) if p)
        risks = sorted(r for r in (risk.get(c, "") for c in cases) if r)
        created, closed = parse_time(i["createdAt"]), parse_time(i.get("closedAt"))
        labels = [l["name"] for l in i.get("labels", [])]
        rows.append({
            "number": i["number"],
            "title": i["title"],
            "url": i["url"],
            "state": "closed" if i["state"] == "CLOSED" else "open",
            "state_reason": (i.get("stateReason") or "").lower(),
            "created_at": i["createdAt"],
            "closed_at": i.get("closedAt") or "",
            # 見つけてから閉じるまで（開いているものは今まで）の時間
            "hours_open": round(((closed or now) - created).total_seconds() / 3600, 1),
            "cases": " ".join(cases),
            "priority": prios[0] if prios else "",
            "risk": risks[0] if risks else "",
            "blocker": "blocker" in labels,
            "labels": " ".join(l for l in labels if l != label),
            "fix_prs": " ".join(f"#{p['number']}" for p in i.get("closedByPullRequestsReferences", [])),
        })
    return rows


def main(argv: list[str] | None = None, fetch=gh_issues) -> int:
    """fetch は Issue を読む関数（テストでは gh を呼ばないものに差し替える）。"""
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--repo", default="Hashimoto-Noriaki/next-article-share-app")
    ap.add_argument("--label", default="found-in-stg")
    ap.add_argument("--ledger", type=Path)
    ap.add_argument("--registry", type=Path, default=REPO / "e2e/playwright-next-article-share-app/test-management")
    ap.add_argument("--risk", type=Path, default=REPO / "risk/next-article-share-app/priority-table.md")
    a = ap.parse_args(argv)

    known = registry_ids(a.registry)
    if not known:
        print(f"エラー: registry からケース ID を 1 件も読めなかった: {a.registry}", file=sys.stderr)
        return 1
    risk = read_risk(a.risk)
    priority = read_ledger(a.ledger)
    try:
        issues = fetch(a.repo, a.label)
    except (OSError, subprocess.CalledProcessError) as e:
        print(f"エラー: gh で Issue を読めなかった: {e}", file=sys.stderr)
        return 1
    if len(issues) >= ISSUE_LIMIT:
        print(f"警告: Issue が {ISSUE_LIMIT} 件に達した。古いものが漏れている可能性がある", file=sys.stderr)

    now = datetime.now(timezone.utc)
    rows = build_rows(issues, known, risk, priority, a.label, now)

    meta = [
        {"label": "リポジトリ", "value": a.repo},
        {"label": "ラベル", "value": a.label},
        {"label": "取得日時", "value": now.strftime("%Y-%m-%dT%H:%M:%SZ")},
        {"label": "台帳の CSV", "value": a.ledger.name if a.ledger else "渡していない（priority は空）"},
        {"label": "build-staging-issues.py", "value": Path(__file__).read_text(encoding="utf-8"),
         "type": "code", "lang": "python"},
    ]
    json.dump({"rows": rows, "meta": meta}, sys.stdout, ensure_ascii=False, indent=1)
    sys.stdout.write("\n")
    return 0


if __name__ == "__main__":
    sys.exit(main())
