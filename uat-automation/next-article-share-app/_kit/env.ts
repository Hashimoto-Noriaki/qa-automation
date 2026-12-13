import path from 'node:path';
import environments from '../environments.json';

/**
 * 環境・実行 ID・チケットと TC の名前（design.md 2 章の env）。
 *
 * - 環境は UAT_ENV（local / stg / prod）。既定は local
 * - 本番の URL はリポジトリに書かない（AGENTS.md）。UAT_PROD_URL で渡す
 * - 実行 ID は 1 回の実行で共通。scripts/run.mjs が UAT_RUN_ID に入れる
 */

export type EnvName = 'local' | 'stg' | 'prod';

export function envName(): EnvName {
  const v = process.env.UAT_ENV ?? 'local';
  if (v !== 'local' && v !== 'stg' && v !== 'prod') throw new Error(`UAT_ENV は local / stg / prod のどれか（指定: ${v}）`);
  return v;
}

export function baseURL(env: EnvName = envName()): string {
  if (env === 'prod') {
    const url = process.env.UAT_PROD_URL;
    if (!url) throw new Error('本番の URL は UAT_PROD_URL で渡す（リポジトリには書かない）');
    return url;
  }
  return environments[env];
}

export function runId(): string {
  process.env.UAT_RUN_ID ??= new Date().toISOString().replace(/[:.]/g, '-');
  return process.env.UAT_RUN_ID;
}

export const PROJECT_DIR = path.resolve(__dirname, '..');
export const TICKETS_DIR = path.join(PROJECT_DIR, 'tickets');

/** ログイン状態の置き場（git 管理外）。環境ごとに 1 つ */
export function storageStatePath(env: EnvName = envName()): string {
  return path.join(PROJECT_DIR, '.auth', `${env}.json`);
}

export interface Where {
  /** tickets/<日付>/<チケット>/ の <日付>/<チケット>。tickets の外の spec は「selftest」など、親のディレクトリ名 */
  ticket: string;
  /** チケットのディレクトリ。証跡は <ここ>/evidence/<環境>/ に置く */
  ticketDir: string;
  /** テスト名の頭の「TC1」「TC1-TC2」。無ければテスト名そのまま */
  tc: string;
}

/** spec のファイルとテスト名から、チケットと TC を決める（テスト名は「TC<番号>: 依頼票の TC 名」） */
export function where(specFile: string, title: string): Where {
  const dir = path.dirname(specFile);
  const rel = path.relative(TICKETS_DIR, dir);
  const inTickets = !rel.startsWith('..') && !path.isAbsolute(rel) && rel.split(path.sep).length >= 2;
  const ticket = inTickets ? rel.split(path.sep).slice(0, 2).join('/') : path.basename(dir);
  const ticketDir = inTickets ? path.join(TICKETS_DIR, ...rel.split(path.sep).slice(0, 2)) : dir;
  const m = title.match(/^(TC\d+(?:-TC\d+)*)\s*[:：]/);
  return { ticket, ticketDir, tc: m ? m[1] : title.replace(/[\\/:*?"<>|\s]+/g, '_').slice(0, 60) };
}
