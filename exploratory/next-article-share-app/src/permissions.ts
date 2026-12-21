import fs from 'node:fs';
import path from 'node:path';
import { BrowserContext } from '@playwright/test';
import type { ExploreConfig } from '../explore.config';
import { CrawlResult, Finding, templateOf } from './crawler';
import { Guard } from './guard';

/**
 * 権限の表（exploratory/docs/guideline.md 2 章「権限」）。
 * 巡回で見つかった全画面を、ロールごとに URL を直接開いて、見えるか・どこへ飛ばされるかを表にする。
 * 「画面上の導線は無いのに、URL を直接開くと見える」画面を権限漏れの候補（高）として出す。
 */

/** 権限の一番低いロール。このロールで見える画面は公開の画面とみなす */
const PUBLIC_ROLE = 'anonymous';

export interface Cell {
  /** 直接開いて、その画面がそのまま表示された */
  accessible: boolean;
  /** 表に出す短い表記: 表示 / →/login / HTTP 404 / 真っ白 / エラー */
  label: string;
}

export interface PermissionRow {
  template: string;
  url: string;
  cells: Record<string, Cell>;
}

export interface PermissionTable {
  roles: string[];
  rows: PermissionRow[];
  /** 権限漏れの候補（高） */
  candidates: Finding[];
  /** 導線は無いが公開の画面（低。仕様の確認用） */
  notes: Finding[];
  /** 導線の判定ができなかったロールと理由（巡回の打ち切り・結果なし） */
  notJudged: Record<string, string>;
}

export interface RoleEntry {
  role: string;
  context: BrowserContext;
  guard: Guard;
  /** そのロールの巡回結果。無ければ導線の判定をしない */
  crawl: CrawlResult | null;
}

async function probe(entry: RoleEntry, url: string, cfg: ExploreConfig): Promise<Cell> {
  const page = await entry.context.newPage();
  try {
    await entry.guard.waitIfThrottled();
    const res = await page.goto(url, { waitUntil: 'load', timeout: cfg.hangMs });
    await page.waitForLoadState('networkidle', { timeout: 5_000 }).catch(() => {});
    const status = res?.status() ?? 0;
    const finalT = templateOf(page.url());
    if (status >= 400) return { accessible: false, label: `HTTP ${status}` };
    if (finalT !== templateOf(url)) return { accessible: false, label: `→${finalT}` };
    const text = (
      await page
        .locator('body')
        .innerText({ timeout: 5_000 })
        .catch(() => '')
    ).trim();
    if (!text) return { accessible: false, label: '真っ白' };
    if (cfg.errorTextPatterns.some((re) => re.test(text))) return { accessible: false, label: 'エラー表示' };
    return { accessible: true, label: '表示' };
  } catch (e) {
    return {
      accessible: false,
      label: `エラー（${(e instanceof Error ? e.message : String(e)).split('\n')[0].slice(0, 60)}）`,
    };
  } finally {
    await page.close();
  }
}

export async function buildPermissionTable(entries: RoleEntry[], cfg: ExploreConfig): Promise<PermissionTable> {
  // 対象: どれかのロールが訪問した画面。同じテンプレートは最初に見つかった URL で開く
  const targets = new Map<string, string>();
  for (const e of entries)
    for (const s of e.crawl?.screens ?? []) if (s.visited && !targets.has(s.template)) targets.set(s.template, s.url);

  const rows: PermissionRow[] = [];
  for (const [template, url] of [...targets].sort(([a], [b]) => a.localeCompare(b))) {
    const cells: Record<string, Cell> = {};
    for (const e of entries) cells[e.role] = await probe(e, url, cfg);
    rows.push({ template, url, cells });
  }

  const candidates: Finding[] = [];
  const notes: Finding[] = [];
  const notJudged: Record<string, string> = {};
  for (const e of entries) {
    if (!e.crawl) {
      notJudged[e.role] = '同じ実行の巡回結果が無い';
      continue;
    }
    if (e.crawl.truncated) {
      notJudged[e.role] = '巡回を打ち切ったので「導線が無い」と言い切れない';
      continue;
    }
    const reachable = new Set(e.crawl.screens.filter((s) => s.visited).map((s) => s.template));
    for (const row of rows) {
      if (!row.cells[e.role].accessible || reachable.has(row.template)) continue;
      // 未ログインでも見える画面は公開の画面なので、権限漏れではない（導線が無いだけ。低として残す）
      const isPublic = e.role !== PUBLIC_ROLE && row.cells[PUBLIC_ROLE]?.accessible === true;
      (isPublic ? notes : candidates).push({
        severity: isPublic ? 'low' : 'high',
        kind: isPublic ? 'reachable-only-by-url' : 'permission-leak-candidate',
        template: row.template,
        url: row.url,
        message: isPublic
          ? `${e.role}: 画面上の導線は無いが、URL を直接開くと表示される（未ログインでも見える公開の画面）`
          : `${e.role}: 画面上の導線は無いが、URL を直接開くと表示される`,
        guardCaused: false,
      });
    }
  }
  return { roles: entries.map((e) => e.role), rows, candidates, notes, notJudged };
}

/** ベースライン用: 画面ごと・ロールごとの表記だけ */
export type PermissionBaseline = Record<string, Record<string, string>>;

export function toPermissionBaseline(t: PermissionTable): PermissionBaseline {
  const out: PermissionBaseline = {};
  for (const r of t.rows) out[r.template] = Object.fromEntries(t.roles.map((role) => [role, r.cells[role].label]));
  return out;
}

/** 前回から変わったセル（権限の変化）を中の検知にする。前回に無い画面は対象外（新しい画面は巡回側の比較で出る） */
export function comparePermissions(prev: PermissionBaseline, cur: PermissionTable): Finding[] {
  const out: Finding[] = [];
  for (const r of cur.rows) {
    const before = prev[r.template];
    if (!before) continue;
    for (const role of cur.roles) {
      const was = before[role];
      const now = r.cells[role].label;
      if (was !== undefined && was !== now) {
        out.push({
          severity: 'medium',
          kind: 'permission-change',
          template: r.template,
          url: r.url,
          message: `${role}: ${was} → ${now}`,
          guardCaused: false,
        });
      }
    }
  }
  return out;
}

const ROOT = path.resolve(__dirname, '..');

export function loadPermissionBaseline(env: string): PermissionBaseline | null {
  const file = path.join(ROOT, 'baseline', env, 'permissions.json');
  return fs.existsSync(file) ? (JSON.parse(fs.readFileSync(file, 'utf8')) as PermissionBaseline) : null;
}

export function savePermissions(env: string, runId: string, t: PermissionTable, markdown: string) {
  for (const dir of [path.join(ROOT, 'results', env, runId), path.join(ROOT, 'results', env, 'latest')]) {
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'permissions.json'), JSON.stringify(t, null, 2));
    fs.writeFileSync(
      path.join(dir, 'permissions.baseline.json'),
      JSON.stringify(toPermissionBaseline(t), null, 2) + '\n',
    );
    fs.writeFileSync(path.join(dir, 'permissions.md'), markdown);
  }
}

export function renderPermissions(t: PermissionTable, changes: Finding[] | null, env: string): string {
  const lines: string[] = [];
  const row = (cells: string[]) => lines.push(`| ${cells.map((c) => c.replace(/\|/g, '\\|')).join(' | ')} |`);
  const high = t.candidates.length;
  lines.push(`# 権限の表: ${env}`, '');
  lines.push(
    `- 結論: **${high ? `権限漏れの候補 ${high} 件` : '権限漏れの候補なし'}**（権限の変化 ${changes?.length ?? 0} 件）`,
  );
  lines.push(`- 画面: ${t.rows.length} / ロール: ${t.roles.join(', ')}`);
  for (const [role, why] of Object.entries(t.notJudged)) lines.push(`- ${role} は導線の判定をしていない（${why}）`);
  lines.push('');

  lines.push('## 権限漏れの候補（導線は無いが、URL を直接開くと見える）', '');
  if (t.candidates.length)
    for (const c of t.candidates) lines.push(`- [${c.severity}] ${c.template}（${c.url}）— ${c.message}`);
  else lines.push('なし');
  lines.push('');

  lines.push('## 導線は無いが URL で開ける公開の画面（低。仕様の確認用）', '');
  if (t.notes.length) for (const c of t.notes) lines.push(`- [${c.severity}] ${c.template} — ${c.message}`);
  else lines.push('なし');
  lines.push('');

  lines.push('## 前回からの権限の変化', '');
  if (!changes) lines.push('ベースラインが無いため比較していない。');
  else if (changes.length) for (const c of changes) lines.push(`- ${c.template} — ${c.message}`);
  else lines.push('なし');
  lines.push('');

  lines.push('## 表（URL を直接開いた結果）', '');
  row(['画面', ...t.roles]);
  row(['---', ...t.roles.map(() => '---')]);
  for (const r of t.rows) row([r.template, ...t.roles.map((role) => r.cells[role].label)]);
  lines.push('');
  return lines.join('\n');
}
