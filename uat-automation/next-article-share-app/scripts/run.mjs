#!/usr/bin/env node
// UAT を流す入口（design.md 2 章の run）。OS の差が出ないよう、シェルではなく Node で書く。
//
//   node scripts/run.mjs login <local|stg|prod>                  ログイン状態を作る（UAT_EMAIL / UAT_PASSWORD）
//   node scripts/run.mjs <local|stg|prod> <チケットのディレクトリ> [playwright の引数...]
//
// - 自己テスト → チケットの spec → 判定案（summary）の順に流す
// - 本番は UAT_PROD_URL と --prod-ok（人が了承した印）が要る。本番では書き込みを止める（_kit/policy.ts）
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const project = path.resolve(here, '..');
const args = process.argv.slice(2);
const usage = () => {
  console.error('使い方: node scripts/run.mjs <local|stg|prod> <チケットのディレクトリ> [--prod-ok] [playwright の引数...]');
  console.error('        node scripts/run.mjs login <local|stg|prod> [--prod-ok]');
  process.exit(2);
};
const envs = ['local', 'stg', 'prod'];
const login = args[0] === 'login';
const env = login ? args[1] : args[0];
if (!envs.includes(env)) usage();
const prodOk = args.includes('--prod-ok');
if (env === 'prod') {
  if (!process.env.UAT_PROD_URL) {
    console.error('本番の URL を UAT_PROD_URL で渡す（リポジトリには書かない）');
    process.exit(2);
  }
  if (!prodOk) {
    console.error('本番で流す前に、人の了承を取って --prod-ok を付ける（uat/docs/guideline.md 3 章 6）');
    process.exit(2);
  }
}
const runId = new Date().toISOString().replace(/[:.]/g, '-');
const childEnv = { ...process.env, UAT_ENV: env, UAT_RUN_ID: runId };
const npx = process.platform === 'win32' ? 'npx.cmd' : 'npx';
const pw = (extra) => spawnSync(npx, ['playwright', 'test', ...extra], { cwd: project, env: childEnv, stdio: 'inherit', shell: process.platform === 'win32' });

if (login) {
  const r = pw(['--project=login']);
  process.exit(r.status ?? 1);
}

const ticket = args[1];
if (!ticket) usage();
const ticketDir = path.resolve(process.cwd(), ticket);
if (!fs.existsSync(ticketDir)) {
  console.error(`チケットのディレクトリが無い: ${ticketDir}`);
  process.exit(2);
}
const rest = args.slice(2).filter((a) => a !== '--prod-ok');
console.log(`UAT: 環境=${env} 実行ID=${runId} チケット=${path.relative(project, ticketDir)}`);
const r = pw(['--project=uat', path.relative(project, ticketDir), ...rest]);
const s = spawnSync(process.execPath, [path.join(here, 'summary.mjs'), ticketDir, env, runId], { stdio: 'inherit' });
process.exit(r.status || s.status || 0);
