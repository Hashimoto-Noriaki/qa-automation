import fs from 'node:fs';
import path from 'node:path';
import type { CrawlResult, Finding } from './crawler';

/**
 * 結果の保存・前回（ベースライン）との比較・レポート（exploratory/docs/guideline.md 6 章）。
 *
 * results/<環境>/<日時>/<ロール>.json   … 全部入り（git 管理外）
 * results/<環境>/latest/                … 直近の実行のコピー
 * baseline/<環境>/<ロール>.json          … 人が承認したもの（npm run approve で latest から作る。commit する）
 */

/** ベースラインに残す、実行ごとに揺れない部分 */
export interface Baseline {
  role: string;
  truncated: boolean;
  screens: { template: string; visited: boolean; status?: number }[];
  edges: string[];
  findings: string[];
}

export interface Diff {
  lostScreens: string[];
  newScreens: string[];
  lostEdges: string[];
  newEdges: string[];
  newFindings: string[];
  resolvedFindings: string[];
  /** どちらかが打ち切られていたら、消えた画面・遷移は言い切れない */
  unreliable: boolean;
}

const ROOT = path.resolve(__dirname, '..');
const findingKey = (f: Finding) => `[${f.severity}] ${f.kind} ${f.template}: ${f.message}`;

export function toBaseline(r: CrawlResult): Baseline {
  return {
    role: r.role,
    truncated: r.truncated,
    screens: r.screens.map((s) => ({ template: s.template, visited: s.visited, status: s.status })),
    edges: r.edges.map((e) => `${e.from} -(${e.via})-> ${e.to}`).sort(),
    findings: r.findings
      .filter((f) => !f.guardCaused && f.kind !== 'slow')
      .map(findingKey)
      .sort(),
  };
}

export function compare(prev: Baseline, cur: Baseline): Diff {
  const minus = (a: string[], b: string[]) => a.filter((x) => !b.includes(x));
  const prevScreens = prev.screens.filter((s) => s.visited).map((s) => s.template);
  const curScreens = cur.screens.filter((s) => s.visited).map((s) => s.template);
  return {
    lostScreens: minus(prevScreens, curScreens),
    newScreens: minus(curScreens, prevScreens),
    lostEdges: minus(prev.edges, cur.edges),
    newEdges: minus(cur.edges, prev.edges),
    newFindings: minus(cur.findings, prev.findings),
    resolvedFindings: minus(prev.findings, cur.findings),
    unreliable: prev.truncated || cur.truncated,
  };
}

export function loadBaseline(env: string, role: string): Baseline | null {
  const file = path.join(ROOT, 'baseline', env, `${role}.json`);
  return fs.existsSync(file) ? (JSON.parse(fs.readFileSync(file, 'utf8')) as Baseline) : null;
}

/** 同じ実行（runId）の別ロールの結果を読む。無ければ null */
export function loadResult(env: string, runId: string, role: string): CrawlResult | null {
  const file = path.join(ROOT, 'results', env, runId, `${role}.json`);
  return fs.existsSync(file) ? (JSON.parse(fs.readFileSync(file, 'utf8')) as CrawlResult) : null;
}

export function saveResult(env: string, runId: string, r: CrawlResult, markdown: string) {
  for (const dir of [path.join(ROOT, 'results', env, runId), path.join(ROOT, 'results', env, 'latest')]) {
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, `${r.role}.json`), JSON.stringify(r, null, 2));
    fs.writeFileSync(path.join(dir, `${r.role}.baseline.json`), JSON.stringify(toBaseline(r), null, 2) + '\n');
    fs.writeFileSync(path.join(dir, `${r.role}.md`), markdown);
  }
}

/** 前回比較で消えたもの（重さ: 中）を検知に足す */
export function diffFindings(diff: Diff): Finding[] {
  if (diff.unreliable) return [];
  return [
    ...diff.lostScreens.map((t) => ({
      severity: 'medium' as const,
      kind: 'lost-screen',
      template: t,
      url: '',
      message: '前回は辿り着けた画面に辿り着けない',
      guardCaused: false,
    })),
    ...diff.lostEdges.map((e) => ({
      severity: 'medium' as const,
      kind: 'lost-transition',
      template: e.split(' ')[0],
      url: '',
      message: `前回あった遷移が無い: ${e}`,
      guardCaused: false,
    })),
  ];
}

export function renderMarkdown(r: CrawlResult, diff: Diff | null, env: string): string {
  const all = [...r.findings, ...(diff ? diffFindings(diff) : [])];
  const real = all.filter((f) => !f.guardCaused);
  const byGuard = all.filter((f) => f.guardCaused);
  const count = (s: string) => real.filter((f) => f.severity === s).length;
  const visited = r.screens.filter((s) => s.visited);
  const lines: string[] = [];
  const row = (cells: (string | number | undefined)[]) =>
    lines.push(`| ${cells.map((c) => String(c ?? '').replace(/\|/g, '\\|')).join(' | ')} |`);

  lines.push(`# 探索的テスト: ${env} / ${r.role}`, '');
  lines.push(`- 接続先: ${r.baseURL}`);
  lines.push(`- 開始: ${r.startedAt}（${Math.round(r.durationMs / 1000)} 秒）`);
  lines.push(
    `- 結論: **${count('high') ? `高 ${count('high')} 件あり` : '高なし'}**（中 ${count('medium')} / 低 ${count('low')}。安全装置起因 ${byGuard.length} 件は別枠）`,
  );
  lines.push(
    `- 画面: 訪問 ${visited.length} / 発見 ${r.screens.length}${r.truncated ? '（**持ち時間・上限で打ち切り**）' : ''}`,
  );
  lines.push(`- 遮断した通信: ${r.blocked.length} 件 / キャンセルしたダイアログ: ${r.dialogs.length} 件`, '');

  lines.push('## 検知（安全装置起因を除く）', '');
  if (real.length) {
    row(['重さ', '種類', '画面', '内容']);
    row(['---', '---', '---', '---']);
    for (const f of real) row([f.severity, f.kind, f.template, f.message]);
  } else lines.push('なし');
  lines.push('');

  if (diff) {
    lines.push('## 前回比較', '');
    if (diff.unreliable) lines.push('> 前回か今回が打ち切られているため、消えた画面・遷移は参考値。', '');
    const list = (title: string, items: string[]) => {
      lines.push(`- ${title}: ${items.length} 件`);
      for (const i of items) lines.push(`  - ${i}`);
    };
    list('辿り着けなくなった画面', diff.lostScreens);
    list('新しく見つかった画面', diff.newScreens);
    list('無くなった遷移', diff.lostEdges);
    list('新しい遷移', diff.newEdges);
    list('新しい検知', diff.newFindings);
    list('出なくなった検知', diff.resolvedFindings);
    lines.push('');
  } else {
    lines.push(
      '## 前回比較',
      '',
      'ベースラインが無いため比較していない（`npm run approve` で今回の結果をベースラインにできる）。',
      '',
    );
  }

  lines.push('## 画面一覧', '');
  row(['画面', '状態', 'HTTP', '表示(ms)', 'タイトル', '見つけた場所']);
  row(['---', '---', '---', '---', '---', '---']);
  for (const s of r.screens)
    row([s.template, s.visited ? '訪問' : '未訪問', s.status, s.loadMs, s.title, s.foundFrom.join(', ') || '(開始)']);
  lines.push('');

  lines.push('## 遷移', '');
  row(['元', '先', '方法', 'ラベル']);
  row(['---', '---', '---', '---']);
  for (const e of r.edges) row([e.from, e.to, e.via, e.label]);
  lines.push('');

  lines.push('## 押したボタン', '');
  row(['画面', 'ラベル', '結果']);
  row(['---', '---', '---']);
  for (const b of r.buttons) row([b.template, b.label, b.result]);
  lines.push('');

  lines.push('## 安全装置起因（本物の不具合と分けて表示）', '');
  for (const f of byGuard) lines.push(`- [${f.severity}] ${f.kind} ${f.template}: ${f.message}`);
  if (!byGuard.length) lines.push('なし');
  lines.push('');

  lines.push('## 遮断した通信（許可リストを育てる材料）', '');
  const grouped = new Map<string, number>();
  for (const b of r.blocked) {
    const u = new URL(b.url);
    const key = `${b.method} ${u.origin}${u.pathname} — ${b.reason}`;
    grouped.set(key, (grouped.get(key) ?? 0) + 1);
  }
  for (const [k, n] of grouped) lines.push(`- ${k}（${n} 回）`);
  if (!grouped.size) lines.push('なし');
  lines.push('');

  if (r.externalLinks.length) {
    lines.push('## 外部リンク（訪問しない）', '');
    for (const l of r.externalLinks) lines.push(`- ${l}`);
    lines.push('');
  }
  return lines.join('\n');
}

export function highCount(r: CrawlResult, diff: Diff | null): number {
  return [...r.findings, ...(diff ? diffFindings(diff) : [])].filter((f) => !f.guardCaused && f.severity === 'high')
    .length;
}
