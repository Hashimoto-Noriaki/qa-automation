#!/usr/bin/env node
// 実行結果 → 判定案とお願いの一覧（design.md 2 章の summary）。
//
//   node scripts/summary.mjs <チケットのディレクトリ> <環境> [実行ID]
//
// <チケット>/evidence/<環境>/runs/<実行ID>.jsonl（actor.ts が TC ごとに書く）を読み、
// <チケット>/evidence/<環境>/summary/summary-<実行ID>.md を書く。実行 ID を省くと最新の実行。
// 判定の区分は uat/docs/guideline.md 4 章。確定するのは人。
import fs from 'node:fs';
import path from 'node:path';

const [ticketArg, env, runArg] = process.argv.slice(2);
if (!ticketArg || !env) {
  console.error('使い方: node scripts/summary.mjs <チケットのディレクトリ> <環境> [実行ID]');
  process.exit(2);
}
const root = path.join(path.resolve(ticketArg), 'evidence', env);
const runsDir = path.join(root, 'runs');
if (!fs.existsSync(runsDir)) {
  console.error(`実行の記録が無い: ${runsDir}`);
  process.exit(1);
}
const runId = runArg ?? fs.readdirSync(runsDir).filter((f) => f.endsWith('.jsonl')).sort().pop()?.replace(/\.jsonl$/, '');
const file = path.join(runsDir, `${runId}.jsonl`);
if (!runId || !fs.existsSync(file)) {
  console.error(`実行の記録が無い: ${file}`);
  process.exit(1);
}
const rows = fs.readFileSync(file, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
rows.sort((a, b) => a.tc.localeCompare(b.tc, 'ja', { numeric: true }));

const cell = (s) => String(s ?? '').replace(/\|/g, '\\|').replace(/\n/g, ' ');
const marks = (r, t) => (r.marks ?? []).filter((m) => m.type === t);
function attach(r) {
  const out = [];
  for (const m of marks(r, 'needsConfirmation')) out.push(`聞くこと: ${m.question}（${m.impact}）`);
  for (const m of marks(r, 'preparationBroken')) out.push(`準備が崩れていた: ${m.description}（${m.error}）`);
  for (const m of marks(r, 'notExecutable')) out.push(`理由: ${m.reason} / 根拠: ${m.basis}`);
  for (const m of marks(r, 'waitingExternal')) out.push(`${m.service} に依頼: ${m.request}`);
  for (const m of marks(r, 'waitingAdmin')) out.push(`管理操作: ${m.operation}（${m.target}）`);
  for (const m of marks(r, 'policyViolation')) out.push(`操作の制限で停止: ${m.method} ${m.url}（${m.reason}）。spec を直すか範囲を確かめる`);
  if (r.verdict === 'FAIL') out.push(`時刻: ${r.finishedAt} / ${r.error}`);
  for (const m of marks(r, 'noteUnchecked')) out.push(`確認していない範囲: ${m.scope}`);
  return out.join('<br>');
}

const count = {};
for (const r of rows) count[r.verdict] = (count[r.verdict] ?? 0) + 1;
const asks = rows.flatMap((r) => [
  ...marks(r, 'needsConfirmation').map((m) => `- ${r.tc}: ${m.question}（${m.impact}）`),
  ...marks(r, 'waitingExternal').map((m) => `- ${r.tc}: ${m.service} に ${m.request}`),
  ...marks(r, 'waitingAdmin').map((m) => `- ${r.tc}: 管理画面で ${m.operation}（${m.target}）`),
  ...marks(r, 'preparationBroken').map((m) => `- ${r.tc}: 準備を直す — ${m.description}`),
]);
const toggles = rows.flatMap((r) => marks(r, 'noteToggle').map((m) => `- ${m.name}: ${m.state}（切り替える人: ${m.owner}）`));
const observed = rows.flatMap((r) => marks(r, 'noteObserved').map((m) => `- ${r.tc}: ${m.text}`));

const lines = [
  `# 判定案（${rows[0]?.ticket ?? ''} / ${env} / ${runId}）`,
  '',
  '判定はまだ案。確定するのは人（uat/docs/guideline.md 1 章）。',
  '',
  `- 環境: ${env}`,
  `- 実行 ID: ${runId}`,
  `- 件数: ${Object.entries(count).map(([k, v]) => `${k} ${v}`).join('、')}`,
  '',
  '| TC | テスト名 | 判定案 | アカウント | 添えるもの | 証跡 |',
  '| --- | --- | --- | --- | --- | --- |',
  ...rows.map((r) => `| ${cell(r.tc)} | ${cell(r.title)} | ${cell(r.verdict)} | ${cell(r.account)} | ${cell(attach(r))} | ${cell(r.evidence)} |`),
  '',
  '## お願いの一覧',
  '',
  ...(asks.length ? asks : ['- なし']),
  '',
  '## 前提の設定',
  '',
  ...(toggles.length ? toggles : ['- なし']),
  '',
  '## 所見（判定には効かない）',
  '',
  ...(observed.length ? observed : ['- なし']),
  '',
];
const outDir = path.join(root, 'summary');
fs.mkdirSync(outDir, { recursive: true });
const out = path.join(outDir, `summary-${runId}.md`);
fs.writeFileSync(out, lines.join('\n'));
console.log(`判定案: ${out}`);
