#!/usr/bin/env python3
"""セキュリティのニュースを情報源から取ってきて、月ごとのまとめの下書き（Markdown）を作る（#126）。

使い方（リポジトリのルートで実行。手順は insights/security/README.md）:

    python3 insights/security/scripts/fetch-security-news.py \
        [--since 2026-12-01] [--until 2026-12-31] \
        > /tmp/security-news-2026-12.md

- 情報源・キーワード・パッケージは insights/security/sources.md から読む（状態が「使う」の行だけ）。
  形式が「手で」の行は取らず、下書きの最後に「手で見る」として並べる。
- --since・--until は公開日（更新日）の範囲で、日本時間の日付で比べる。既定は今月の 1 日から今日まで。
- 取れなかった情報源は下書きにエラーとして書き、ほかの情報源は続ける（終了コードは 0）。
- 出力は下書きで、そのままコミットしない。読んで、関係のあるものだけを
  insights/security/YYYY/YYYY-MM.md に書式どおりに書く。
- 送るのは公開のフィードへの GET だけ（GitHub の API には、環境変数 GITHUB_TOKEN があれば付ける）。
  接続先は https だけで、転送（リダイレクト）は元と同じホストにだけ従う。GHSA の次のページも
  https://api.github.com/advisories のものだけをたどる（応答の内容で、設定していない宛先に接続しないため）。
- 標準ライブラリだけを使う。
"""
from __future__ import annotations

import argparse
import http.client
import json
import os
import re
import sys
import urllib.error
import urllib.request
import xml.etree.ElementTree as ET
from dataclasses import dataclass, field
from datetime import date, datetime, timedelta, timezone
from email.utils import parsedate_to_datetime
from pathlib import Path
from urllib.parse import urlsplit

HERE = Path(__file__).resolve().parent
SOURCES = HERE.parent / "sources.md"
TABLE_ROW = re.compile(r"^\|(.+)\|\s*$")
LINK = re.compile(r"<(https?://[^>]+)>")
BULLET_CODE = re.compile(r"^- `([^`]+)`\s*$")
USER_AGENT = "qa-automation-insights/1.0 (+https://github.com/Hashimoto-Noriaki/qa-automation)"
TIMEOUT = 30
GHSA_MAX_PAGES = 20
GHSA_API = "https://api.github.com/advisories"
SUMMARY_MAX = 160
# 応答の大きさの上限（KEV の JSON が 2026-12 で約 1.5MB。壊れた・悪意のある応答でメモリを使い切らないため）
MAX_BYTES = 20 * 1024 * 1024
# 期間の判定は日本時間の日付でする（月の区切りを、まとめを書く側の日付にそろえる）
JST = timezone(timedelta(hours=9))

NS = {
    "rss1": "http://purl.org/rss/1.0/",
    "rdf": "http://www.w3.org/1999/02/22-rdf-syntax-ns#",
    "dc": "http://purl.org/dc/elements/1.1/",
    "atom": "http://www.w3.org/2005/Atom",
}


@dataclass
class Source:
    name: str
    region: str
    feed: str
    kind: str
    filter: str


@dataclass
class Item:
    title: str
    url: str
    published: datetime | None
    summary: str = ""
    # キーワード・パッケージの照合に使う文字列（表示はしない）
    haystack: str = ""
    packages: list[str] = field(default_factory=list)
    severity: str = ""


@dataclass
class Config:
    sources: list[Source]
    manual: list[Source]
    keywords: list[str]
    packages: list[str]


# ---------- sources.md を読む ----------


def cells(line: str) -> list[str]:
    m = TABLE_ROW.match(line)
    return [c.strip() for c in m.group(1).split("|")] if m else []


def unlink(text: str) -> str:
    m = LINK.search(text)
    return m.group(1) if m else text


def parse_sources(text: str) -> Config:
    sources: list[Source] = []
    manual: list[Source] = []
    keywords: list[str] = []
    packages: list[str] = []
    section = ""
    header: list[str] = []
    for line in text.splitlines():
        if line.startswith("## "):
            section = line[3:].strip()
            header = []
            continue
        if section in ("キーワード", "パッケージ"):
            m = BULLET_CODE.match(line)
            if m:
                (keywords if section == "キーワード" else packages).append(m.group(1))
            continue
        row = cells(line)
        if not row:
            continue
        if not header:
            header = row
            continue
        if set("".join(row)) <= set("-: "):
            continue
        rec = dict(zip(header, row))
        if rec.get("状態") != "使う":
            continue
        src = Source(
            name=rec.get("情報源", ""),
            region=section,
            feed=unlink(rec.get("フィード", "")),
            kind=rec.get("形式", ""),
            filter=rec.get("絞り込み", ""),
        )
        (manual if src.kind == "手で" else sources).append(src)
    return Config(sources, manual, keywords, packages)


# ---------- フィードを読む ----------


def parse_date(text: object) -> datetime | None:
    if not isinstance(text, str) or not text:
        return None
    text = text.strip()
    try:
        d = datetime.fromisoformat(text.replace("Z", "+00:00"))
    except ValueError:
        try:
            d = parsedate_to_datetime(text)
        except (TypeError, ValueError):
            return None
    return d if d.tzinfo else d.replace(tzinfo=timezone.utc)


def strip_tags(text: str | None) -> str:
    text = re.sub(r"<[^>]+>", " ", text or "")
    return re.sub(r"\s+", " ", text).strip()


def shorten(text: str, limit: int = SUMMARY_MAX) -> str:
    return text if len(text) <= limit else text[: limit - 1] + "…"


def _text(el: ET.Element | None, path: str) -> str:
    if el is None:
        return ""
    found = el.find(path, NS)
    if found is None:
        return ""
    # Atom の type="xhtml" は本文が子要素（<div>）に入るので、子孫のテキストもつなぐ
    return "".join(found.itertext()).strip()


def parse_rdf(data: bytes) -> list[Item]:
    root = ET.fromstring(data)
    items = []
    for it in root.findall("rss1:item", NS):
        title = _text(it, "rss1:title")
        desc = strip_tags(_text(it, "rss1:description"))
        items.append(
            Item(
                title=title,
                url=_text(it, "rss1:link") or it.get(f"{{{NS['rdf']}}}about", ""),
                published=parse_date(_text(it, "dc:date")),
                summary=desc,
                haystack=f"{title} {desc}",
            )
        )
    return items


def parse_rss(data: bytes) -> list[Item]:
    root = ET.fromstring(data)
    items = []
    for it in root.iter("item"):
        title = (it.findtext("title") or "").strip()
        desc = strip_tags(it.findtext("description"))
        items.append(
            Item(
                title=title,
                url=(it.findtext("link") or "").strip(),
                published=parse_date(it.findtext("pubDate") or _text(it, "dc:date")),
                summary=desc,
                haystack=f"{title} {desc}",
            )
        )
    return items


def parse_atom(data: bytes) -> list[Item]:
    root = ET.fromstring(data)
    items = []
    for it in root.findall("atom:entry", NS):
        title = _text(it, "atom:title")
        link = ""
        for ln in it.findall("atom:link", NS):
            if ln.get("rel", "alternate") == "alternate":
                link = ln.get("href", "")
                break
        desc = strip_tags(_text(it, "atom:summary") or _text(it, "atom:content"))
        items.append(
            Item(
                title=title,
                url=link,
                published=parse_date(_text(it, "atom:published") or _text(it, "atom:updated")),
                summary=desc,
                haystack=f"{title} {desc}",
            )
        )
    return items


def _objects(value: object, what: str) -> list[dict]:
    """JSON の配列で、要素がすべてオブジェクトであることを確かめる。違えば ValueError（情報源ごとのエラーになる）。"""
    if not isinstance(value, list) or not all(isinstance(v, dict) for v in value):
        raise ValueError(f"{what} の形が想定と違う（オブジェクトの配列ではない）")
    return value


def parse_kev(data: bytes) -> list[Item]:
    doc = json.loads(data)
    if not isinstance(doc, dict):
        raise ValueError("KEV の形が想定と違う（オブジェクトではない）")
    items = []
    for v in _objects(doc.get("vulnerabilities"), "KEV の vulnerabilities"):
        cve = v.get("cveID", "")
        title = f"{cve} {v.get('vendorProject', '')} {v.get('product', '')}: {v.get('vulnerabilityName', '')}"
        items.append(
            Item(
                title=title.strip(),
                url=f"https://nvd.nist.gov/vuln/detail/{cve}",
                published=parse_date(v.get("dateAdded")),
                summary=shorten(v.get("shortDescription", "")),
                haystack=f"{v.get('vendorProject', '')} {v.get('product', '')} {v.get('vulnerabilityName', '')}",
            )
        )
    return items


def parse_ghsa(data: bytes) -> list[Item]:
    items = []
    for a in _objects(json.loads(data), "GHSA の応答"):
        vulns = _objects(a.get("vulnerabilities") or [], "GHSA の vulnerabilities")
        pkgs = sorted(
            {
                str(v["package"]["name"])
                for v in vulns
                if isinstance(v.get("package"), dict) and v["package"].get("name")
            }
        )
        ident = a.get("ghsa_id", "")
        if a.get("cve_id"):
            ident += f"、{a['cve_id']}"
        summary = a.get("summary") or ""
        items.append(
            Item(
                title=f"{summary}（{ident}）",
                url=a.get("html_url", ""),
                published=parse_date(a.get("published_at")),
                haystack=f"{summary} {ident} {' '.join(pkgs)}",
                packages=pkgs,
                severity=a.get("severity") or "",
            )
        )
    return items


PARSERS = {"rdf": parse_rdf, "rss": parse_rss, "atom": parse_atom, "kev": parse_kev}


# ---------- 取ってくる ----------


class SameHostRedirect(urllib.request.HTTPRedirectHandler):
    """転送は、元のリクエストと同じホストへの https にだけ従う。"""

    def redirect_request(self, req, fp, code, msg, headers, newurl):
        old, new = urlsplit(req.full_url), urlsplit(newurl)
        if new.scheme != "https" or new.hostname != old.hostname:
            raise urllib.error.URLError(f"別のホストへの転送には従わない: {newurl}")
        return super().redirect_request(req, fp, code, msg, headers, newurl)


OPENER = urllib.request.build_opener(SameHostRedirect)


def http_get(url: str) -> tuple[bytes, dict[str, str]]:
    if urlsplit(url).scheme != "https":
        raise ValueError(f"https 以外には接続しない: {url}")
    headers = {"User-Agent": USER_AGENT}
    if url.startswith("https://api.github.com/"):
        headers["Accept"] = "application/vnd.github+json"
        token = os.environ.get("GITHUB_TOKEN")
        if token:
            headers["Authorization"] = f"Bearer {token}"
    req = urllib.request.Request(url, headers=headers)
    with OPENER.open(req, timeout=TIMEOUT) as res:
        data = res.read(MAX_BYTES + 1)
        if len(data) > MAX_BYTES:
            raise ValueError(f"応答が大きすぎる（{MAX_BYTES} バイトを超えた）: {url}")
        return data, {k.lower(): v for k, v in res.headers.items()}


def next_link(link_header: str) -> str | None:
    for part in link_header.split(","):
        m = re.search(r'<([^>]+)>;\s*rel="next"', part)
        if m:
            url = m.group(1)
            # 次のページは GHSA の API のものだけをたどる
            if not url.startswith(GHSA_API + "?"):
                raise ValueError(f"GHSA の次のページが API の外を指している: {url}")
            return url
    return None


def fetch_ghsa(ecosystem: str, since: date, until: date, get=http_get) -> tuple[list[Item], str | None]:
    """勧告と、取りこぼしの注記（ページの上限で打ち切ったとき）を返す。"""
    # API の published は UTC の日付で比べるので、日本時間の期間の始まり（UTC では前日の 15 時）を含めるよう
    # 1 日前から引く。期間の外のものは select（in_range）で日本時間の日付で落とす
    url: str | None = (
        f"{GHSA_API}?type=reviewed"
        f"&ecosystem={ecosystem}&published={(since - timedelta(days=1)).isoformat()}..{until.isoformat()}&per_page=100"
    )
    items: list[Item] = []
    for _ in range(GHSA_MAX_PAGES):
        data, headers = get(url)
        items.extend(parse_ghsa(data))
        url = next_link(headers.get("link", ""))
        if not url:
            return items, None
    return items, f"あり（ページの上限 {GHSA_MAX_PAGES} で打ち切った。期間を分けて取り直す）"


def fetch(src: Source, since: date, until: date, get=http_get) -> tuple[list[Item], str | None]:
    """記事と、取りこぼしの注記（無ければ None）を返す。"""
    if src.kind == "ghsa":
        return fetch_ghsa(src.feed, since, until, get)
    parser = PARSERS.get(src.kind)
    if parser is None:
        raise ValueError(f"知らない形式: {src.kind}")
    data, _ = get(src.feed)
    items = parser(data)
    oldest = oldest_date(src, items)
    gap = f"あり（{oldest.isoformat()} より前）" if oldest and oldest > since else None
    return items, gap


# ---------- 絞り込み ----------


def in_range(item: Item, since: date, until: date) -> bool:
    # 日付の無いものは落とさない（取りこぼすより、下書きで人が捨てるほうがよい）
    if item.published is None:
        return True
    return since <= item.published.astimezone(JST).date() <= until


def keyword_hits(item: Item, keywords: list[str]) -> list[str]:
    hay = item.haystack.lower()
    hits = []
    for kw in keywords:
        k = kw.lower()
        # 英数字だけのキーワードは単語の区切りで照合する（React が Reactive に当たらないように）
        if re.fullmatch(r"[a-z0-9.\- ]+", k):
            if re.search(rf"(?<![a-z0-9]){re.escape(k)}(?![a-z0-9])", hay):
                hits.append(kw)
        elif k in hay:
            hits.append(kw)
    return hits


def select(src: Source, items: list[Item], cfg: Config, since: date, until: date) -> list[tuple[Item, list[str]]]:
    out = []
    for it in items:
        if not in_range(it, since, until):
            continue
        if src.filter == "キーワード":
            hits = keyword_hits(it, cfg.keywords)
            if not hits:
                continue
        elif src.filter.startswith("URL:"):
            needle = src.filter[len("URL:"):].strip().strip("`")
            if needle not in it.url:
                continue
            hits = []
        elif src.filter == "パッケージ":
            hits = [p for p in it.packages if p in cfg.packages]
            if not hits:
                continue
        else:
            hits = []
        out.append((it, hits))
    out.sort(key=lambda x: x[0].published or datetime.max.replace(tzinfo=timezone.utc), reverse=True)
    return out


# ---------- 下書きを書く ----------


def fmt_item(it: Item, hits: list[str]) -> str:
    day = it.published.astimezone(JST).date().isoformat() if it.published else "日付なし"
    line = f"- {day} [{it.title}]({it.url})" if it.url else f"- {day} {it.title}"
    extra = []
    if it.severity:
        extra.append(f"重大度: {it.severity}")
    if it.packages:
        extra.append("パッケージ: " + ", ".join(f"`{p}`" for p in it.packages))
    if hits:
        extra.append("当たった語: " + ", ".join(hits))
    if extra:
        line += "（" + "、".join(extra) + "）"
    if it.summary and it.summary != it.title:
        line += f"\n  - {shorten(it.summary)}"
    return line


# 情報源・載せたもの（取れなかったら例外）・期間内の件数・取りこぼしの注記
Result = tuple[Source, "list | Exception", int, "str | None"]


def render(cfg: Config, results: list[Result], since: date, until: date, today: date) -> str:
    lines = [
        f"# セキュリティのニュースの下書き（{since.isoformat()}〜{until.isoformat()}）",
        "",
        f"取った日: {today.isoformat()}。`insights/security/scripts/fetch-security-news.py` の出力で、コミットしない。",
        "関係のあるものだけを読んで、`insights/security/YYYY/YYYY-MM.md` に書式どおりに書く。",
        "",
        "フィードは新しいものから数十件しか持たないことがある。「取りこぼし」が `あり` の情報源は、",
        "期間の始まりまでさかのぼれていない（フィードのいちばん古いものが期間の始まりより新しい）。",
        "",
        "| 情報源 | 絞り込み | 期間内 | 載せた | 取りこぼし |",
        "| --- | --- | --- | --- | --- |",
    ]
    for src, res, in_period, gap in results:
        shown = "取れなかった" if isinstance(res, Exception) else str(len(res))
        lines.append(f"| {src.name} | {src.filter} | {in_period} | {shown} | {gap or '-'} |")
    region = None
    for src, res, _, _ in results:
        if src.region != region:
            region = src.region
            lines += ["", f"## {region}"]
        lines += ["", f"### {src.name}", ""]
        if isinstance(res, Exception):
            lines.append(f"- 取れなかった: {type(res).__name__}: {res}")
        elif not res:
            lines.append("- なし")
        else:
            lines += [fmt_item(it, hits) for it, hits in res]
    if cfg.manual:
        lines += ["", "## 手で見る", ""]
        lines += [f"- {s.name}（{s.region}）" for s in cfg.manual]
    return "\n".join(lines) + "\n"


def oldest_date(src: Source, items: list[Item]) -> date | None:
    # KEV は全件の一覧なので、さかのぼれないことは無い（GHSA は fetch_ghsa でページの打ち切りを見る）
    if src.kind == "kev":
        return None
    dates = [it.published.astimezone(JST).date() for it in items if it.published]
    return min(dates) if dates else None


def run(cfg: Config, since: date, until: date, today: date, get=http_get) -> str:
    results: list[Result] = []
    for src in cfg.sources:
        try:
            items, gap = fetch(src, since, until, get)
            in_period = sum(1 for it in items if in_range(it, since, until))
            results.append((src, select(src, items, cfg, since, until), in_period, gap))
        # http.client.HTTPException は本文の途中で切れたとき（IncompleteRead）など
        except (
            urllib.error.URLError,
            http.client.HTTPException,
            TimeoutError,
            ET.ParseError,
            ValueError,
            OSError,
        ) as e:
            results.append((src, e, 0, None))
    return render(cfg, results, since, until, today)


def main(argv: list[str] | None = None) -> int:
    today = date.today()
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--since", type=date.fromisoformat, default=today.replace(day=1))
    ap.add_argument("--until", type=date.fromisoformat, default=today)
    ap.add_argument("--sources", type=Path, default=SOURCES, help="情報源の一覧（既定は insights/security/sources.md）")
    args = ap.parse_args(argv)
    if args.since > args.until:
        ap.error("--since が --until より後になっている")
    cfg = parse_sources(args.sources.read_text(encoding="utf-8"))
    sys.stdout.write(run(cfg, args.since, args.until, today))
    return 0


if __name__ == "__main__":
    sys.exit(main())
