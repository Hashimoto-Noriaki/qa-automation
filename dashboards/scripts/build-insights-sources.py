#!/usr/bin/env python3
"""insights の情報源と月ごとのまとめの記事を、ダッシュボード（QA Insights）用の JSON にする（#135）。

    python3 dashboards/scripts/build-insights-sources.py --out-dir dashboards/out   # Artifact に載せる 2 つのファイル
    python3 dashboards/scripts/build-insights-sources.py                            # 全部を 1 つの JSON で標準出力に

読むもの（正本。ダッシュボードの側では値を直さない）:
  - insights/industry/sources.md        情報源・会社・定番の資料・個人の表
  - insights/industry/YYYY/YYYY-MM.md   月ごとのまとめの記事（### の見出しごとに 1 件）

出すもの:
  - sources:  表の 1 行につき 1 件。「入れなかったもの」の表の行は included: false
  - articles: 月ごとのまとめの記事 1 件につき 1 件
  - next_read: 次に読む候補（未確認・本文を読んでいない・確認から日がたった行）

標準ライブラリだけで動く。ネットワークには接続しない。
"""

from __future__ import annotations

import argparse
import datetime as dt
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
DEFAULT_SOURCES = ROOT / "insights/industry/sources.md"
DEFAULT_MONTHS = ROOT / "insights/industry"

# sources.md の ## 見出し → 地域と種類。見出しを足したらここにも足す（足さないと、その表は読まない）
SECTIONS = {
    "日本": ("日本", "情報源"),
    "日本の会社の QA チーム": ("日本", "会社"),
    "日本の定番の資料": ("日本", "定番の資料"),
    "QA について発信している日本の個人": ("日本", "個人"),
    "海外": ("海外", "情報源"),
    "海外の会社の QA・テスト": ("海外", "会社"),
    "QA について発信している個人": ("海外", "個人"),
    "定番の技術記事": ("海外", "定番の資料"),
}

# 表の列の名前 → 出力のフィールド。同じ意味の列は同じフィールドにまとめる
COLUMNS = {
    "情報源": "name",
    "会社": "name",
    "記事": "name",
    "名前": "name",
    "URL": "where",
    "主な発信先": "where",
    "見たところ": "where",
    "種類": "type",
    "テーマ": "type",
    "頻度": "frequency",
    "なぜ見るか": "note",
    "このリポジトリでの使いどころ": "note",
    "メモ": "note",
    "理由": "note",
    "著者": "author",
    "主な著作・取り組み": "works",
    "発信の量": "amount",
    "公開": "latest",
    "最新の記事": "latest",
    "最新の発信": "latest",
    "状態": "status",
    "確認": "confirmed_raw",
}

# 「確認」の列に出る印。本文を読んでいない印は、次に読む候補にする
UNREAD_MARKS = ("未確認", "題・日付のみ", "目次のみ", "検索のみ")
OTHER_MARKS = ("URL 変更", "更新が止まっている")

# <https://...> の形は > まで取る。裸の URL は空白・山括弧・全角の閉じ括弧で止め、末尾の ) は対応が取れていないものだけ外す
ANGLE_URL_RE = re.compile(r"<(https?://[^\s<>]+)>")
URL_RE = re.compile(r"https?://[^\s<>）]+")
CELL_SPLIT_RE = re.compile(r"(?<!\\)\|")
DATE_RE = re.compile(r"\d{4}-\d{2}-\d{2}")
ISSUE_RE = re.compile(r"#(\d+)")
MONTH_FILE_RE = re.compile(r"^(\d{4})-(\d{2})\.md$")


def split_row(line: str) -> list[str]:
    """表の 1 行をセルに分ける。セルの中の \\| は区切りにせず | に戻す。"""
    body = line.strip()
    if body.startswith("|"):
        body = body[1:]
    if body.endswith("|") and not body.endswith("\\|"):
        body = body[:-1]
    return [c.strip().replace("\\|", "|") for c in CELL_SPLIT_RE.split(body)]


def is_divider(cells: list[str]) -> bool:
    return all(re.fullmatch(r":?-{3,}:?", c) for c in cells if c)


def first_url(text: str) -> str | None:
    angle = ANGLE_URL_RE.search(text)
    bare = URL_RE.search(text)
    if angle and (not bare or angle.start(1) <= bare.start()):
        return angle.group(1)
    if not bare:
        return None
    url = bare.group(0)
    # [題](https://...) の閉じ括弧のように、URL の中で開いていない ) は末尾から外す
    while url.endswith(")") and url.count(")") > url.count("("):
        url = url[:-1]
    return url


def parse_sources(text: str) -> list[dict]:
    """sources.md の表を読む。## の見出しで地域と種類を決め、表の前の行で「入れなかったもの」かを決める。"""
    rows: list[dict] = []
    section = None
    header: list[str] | None = None
    excluded = False
    reference = False
    for line in text.splitlines():
        if line.startswith("## "):
            section = line[3:].strip()
            header = None
            excluded = False
            reference = False
            continue
        if not line.startswith("|"):
            if line.strip():
                header = None
                if line.startswith("入れなかったもの"):
                    excluded = True
                elif line.startswith("参考"):
                    reference = True
            continue
        if section not in SECTIONS:
            continue
        cells = split_row(line)
        if header is None:
            header = cells
            continue
        if is_divider(cells):
            continue
        region, kind = SECTIONS[section]
        row: dict = {
            "section": section,
            "region": region,
            "kind": kind,
            "included": not excluded,
            "reference": reference,
        }
        for col, value in zip(header, cells):
            key = COLUMNS.get(col)
            if key is None and col.startswith("2026 年"):
                key = "this_year"
            if key is None:
                continue
            row[key] = value
        row["url"] = first_url(row.get("where", "")) or first_url(" ".join(cells))
        rows.append(row)
    return rows


def confirm_info(raw: str | None) -> tuple[str | None, list[str]]:
    raw = raw or ""
    m = DATE_RE.search(raw)
    marks = [mark for mark in UNREAD_MARKS + OTHER_MARKS if mark in raw]
    return (m.group(0) if m else None), marks


def next_read_reasons(row: dict, today: dt.date, stale_months: int) -> list[str]:
    """次に読む候補にする理由。入れなかった行・休止の行は候補にしない。"""
    if not row["included"] or row.get("status") == "休止":
        return []
    reasons = []
    date, marks = row["confirmed_date"], row["confirm_marks"]
    if "未確認" in marks or (date is None and not marks):
        reasons.append("未確認")
    for mark in ("題・日付のみ", "目次のみ", "検索のみ"):
        if mark in marks:
            reasons.append(f"本文を読んでいない（{mark}）")
    if date is not None:
        months = months_between(dt.date.fromisoformat(date), today)
        if months >= stale_months:
            reasons.append(f"確認から {months} か月")
    return reasons


def months_between(start: dt.date, end: dt.date) -> int:
    """暦の月で数える（2025-11-01 → 2026-12-28 は 13 か月。日がまだ来ていなければ 1 つ減らす）。"""
    months = (end.year - start.year) * 12 + (end.month - start.month)
    if end.day < start.day:
        months -= 1
    return months


def parse_month(path: Path) -> list[dict]:
    """月ごとのまとめの ### 見出しごとに、出典・取った日・分類・次の行動を読む。"""
    m = MONTH_FILE_RE.match(path.name)
    month = f"{m.group(1)}-{m.group(2)}"
    articles: list[dict] = []
    region = None
    current: dict | None = None
    for line in path.read_text(encoding="utf-8").splitlines():
        if line.startswith("## "):
            region = line[3:].strip()
            current = None
            continue
        if line.startswith("### "):
            current = {"month": month, "region": region, "title": line[4:].strip()}
            articles.append(current)
            continue
        if current is None or not line.startswith("- "):
            continue
        key, _, value = line[2:].partition(": ")
        value = value.strip()
        if key == "出典":
            current["source"] = value
            current["url"] = first_url(value)
        elif key == "取った日":
            d = DATE_RE.search(value)
            current["taken"] = d.group(0) if d else value
        elif key == "分類":
            current["categories"] = [c.strip() for c in value.split("/") if c.strip()]
        elif key == "次の行動":
            current["next_action"] = value
            current["next_kind"] = next_kind(value)
            current["issues"] = sorted({int(n) for n in ISSUE_RE.findall(value)})
    return articles


def next_kind(action: str) -> str:
    """次の行動を、絞り込みに使う 5 つの種類にまとめる。"""
    head = action.split("（", 1)[0]
    if "Issue" in head or "コメント" in head or ISSUE_RE.search(head):
        return "Issue・コメント"
    if "比べる表" in head:
        return "比べる表"
    if "台帳" in head or "テスト" in head or "運用" in head:
        return "直す"
    if "様子を見る" in head:
        return "様子を見る"
    if "何もしない" in head:
        return "何もしない"
    return "そのほか"


def build(sources_md: Path, months_dir: Path, today: dt.date, stale_months: int) -> dict:
    sources = parse_sources(sources_md.read_text(encoding="utf-8"))
    for row in sources:
        row["confirmed_date"], row["confirm_marks"] = confirm_info(row.get("confirmed_raw"))
        row["next_read"] = next_read_reasons(row, today, stale_months)

    articles: list[dict] = []
    for path in sorted(months_dir.glob("[0-9][0-9][0-9][0-9]/[0-9][0-9][0-9][0-9]-[0-9][0-9].md")):
        articles.extend(parse_month(path))

    included = [r for r in sources if r["included"]]
    return {
        "generated_at": today.isoformat(),
        "stale_months": stale_months,
        "summary": {
            "sources": len(included),
            "excluded": len(sources) - len(included),
            "next_read": sum(1 for r in sources if r["next_read"]),
            "articles": len(articles),
            "months": sorted({a["month"] for a in articles}),
        },
        "sources": sources,
        "articles": articles,
    }


def flat_sources(data: dict) -> list[dict]:
    """ダッシュボードの表に載せる形（値は文字・数・真偽だけ、行ごとに id）にする。"""
    rows = []
    for i, r in enumerate(data["sources"], 1):
        rows.append({
            "id": f"s{i:03d}",
            "region": r["region"],
            "kind": r["kind"],
            "name": r.get("name", ""),
            "url": r.get("url") or "",
            "where": r.get("where", ""),
            "type": r.get("type", ""),
            "author": r.get("author", ""),
            "works": r.get("works", ""),
            "amount": r.get("amount", ""),
            "this_year": r.get("this_year", ""),
            "latest": r.get("latest", ""),
            "note": r.get("note", ""),
            "status": r.get("status", ""),
            "included": "入れた" if r["included"] else "入れなかった",
            "reference": r["reference"],
            "confirmed": r.get("confirmed_raw", ""),
            "confirmed_date": r["confirmed_date"] or "",
            "next_read": "、".join(r["next_read"]),
        })
    return rows


def flat_articles(data: dict) -> list[dict]:
    rows = []
    for i, a in enumerate(data["articles"], 1):
        rows.append({
            "id": f"a{i:03d}",
            "month": a["month"],
            "region": a.get("region") or "",
            "title": a["title"],
            "url": a.get("url") or "",
            "source": a.get("source", ""),
            "taken": a.get("taken", ""),
            "categories": " / ".join(a.get("categories", [])),
            "next_kind": a.get("next_kind", ""),
            "next_action": a.get("next_action", ""),
            "issues": " ".join(f"#{n}" for n in a.get("issues", [])),
        })
    return rows


def write_files(data: dict, out_dir: Path) -> list[Path]:
    """Artifact に載せる 2 つのファイルを書く（{rows, meta}。meta に作ったスクリプトと元のファイルを書く）。"""
    out_dir.mkdir(parents=True, exist_ok=True)
    code = Path(__file__).read_text(encoding="utf-8")
    meta = [
        {"label": "build-insights-sources.py", "value": code, "type": "code", "lang": "python"},
        {"label": "作った日", "value": data["generated_at"]},
    ]
    written = []
    for name, rows, source in (
        ("insights-sources.json", flat_sources(data), "insights/industry/sources.md"),
        ("insights-articles.json", flat_articles(data), "insights/industry/YYYY/YYYY-MM.md"),
    ):
        path = out_dir / name
        body = {"rows": rows, "meta": meta + [{"label": "元のファイル", "value": source}]}
        path.write_text(json.dumps(body, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
        written.append(path)
    return written


def main(argv: list[str] | None = None) -> int:
    p = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    p.add_argument("--sources", type=Path, default=DEFAULT_SOURCES, help="sources.md")
    p.add_argument("--months", type=Path, default=DEFAULT_MONTHS, help="YYYY/YYYY-MM.md を探すディレクトリ")
    p.add_argument("--today", type=dt.date.fromisoformat, default=dt.date.today(), help="基準の日（YYYY-MM-DD）")
    p.add_argument("--stale-months", type=int, default=6, help="確認からこの月数を過ぎた行を次に読む候補にする")
    p.add_argument("--out-dir", type=Path, help="Artifact に載せる 2 つのファイル（insights-sources.json・insights-articles.json）を書くディレクトリ")
    args = p.parse_args(argv)

    data = build(args.sources, args.months, args.today, args.stale_months)
    missing = [r for r in data["sources"] if not r.get("name")]
    if missing:
        print(f"名前の無い行があります: {len(missing)} 件", file=sys.stderr)
    if args.out_dir:
        for path in write_files(data, args.out_dir):
            print(f"書いた: {path}", file=sys.stderr)
        return 0
    json.dump(data, sys.stdout, ensure_ascii=False, indent=2)
    print()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
