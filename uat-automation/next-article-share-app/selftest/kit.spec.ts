import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import type { Route } from '@playwright/test';
import { test as kit, expect } from '../_kit/actor';
import { envName } from '../_kit/env';
import { Policy } from '../_kit/policy';
import { judge, needsConfirmation, notExecutable, noteObserved, noteUnchecked, prepared } from '../_kit/verdict';

/**
 * キットの自己テスト。アプリには繋がず、偽のサイト（uat-selftest.test）で確かめる。
 * 通らなければチケットの spec を流さない（playwright.config.ts の dependencies）。
 */

const HOST = 'uat-selftest.test';
const SERVER_DATE = 'Wed, 01 Jan 2031 00:00:00 GMT';
const EVIDENCE = path.join(__dirname, 'evidence');
const ROOT = path.join(EVIDENCE, envName());

const PAGE = `<!doctype html><html lang="ja"><head><meta charset="utf-8"><title>selftest</title></head>
<body style="font:16px sans-serif;padding:24px">
  <h1>偽のサイト</h1>
  <button id="send">送信する</button>
  <p id="result">未送信</p>
  <a id="out" href="https://example.com/">外のサイト</a>
  <script>
    document.getElementById('send').addEventListener('click', async () => {
      try {
        const r = await fetch('/api/echo', { method: 'POST', body: 'x' });
        document.getElementById('result').textContent = '応答 ' + r.status;
      } catch (e) {
        document.getElementById('result').textContent = '失敗';
      }
    });
  </script>
</body></html>`;

async function fakeSite(route: Route) {
  const url = new URL(route.request().url());
  if (url.hostname !== HOST) return route.abort();
  const headers = { date: SERVER_DATE };
  if (url.pathname === '/api/echo') return route.fulfill({ status: 201, headers, contentType: 'application/json', body: '{"ok":true}' });
  return route.fulfill({ status: 200, headers, contentType: 'text/html; charset=utf-8', body: PAGE });
}

const stg = kit.extend({ policy: async ({}, use) => use(new Policy('stg', [HOST])) });
const prod = kit.extend({ policy: async ({}, use) => use(new Policy('prod', [HOST])) });
for (const t of [stg, prod]) t.use({ baseURL: `http://${HOST}`, fakeSite: { handle: fakeSite }, evidenceRoot: EVIDENCE, slowMs: 50, useLogin: false });

kit.describe.configure({ mode: 'serial' });

kit.beforeAll(() => {
  fs.rmSync(EVIDENCE, { recursive: true, force: true });
});

stg('TC1: 情報パネル・カーソル・画像・通信の記録', async ({ actor }) => {
  actor.setAccount({ role: '記事の投稿者', userId: 'u-123' });
  await actor.goto('/?token=secret-value');
  const page = await actor.page();
  const panel = page.locator('#__uat_panel');
  await expect(panel).toContainText('selftest / TC1');
  await expect(panel).toContainText('アカウント: 記事の投稿者（u-123）');
  await expect(panel).toContainText(`URL: http://${HOST}/`);
  await expect(panel).not.toContainText('secret-value');
  await expect(panel).toContainText('（サーバー基準）');
  expect(actor.now().getUTCFullYear()).toBe(2031);
  await expect(page.locator('#__uat_cursor')).toBeAttached();
  await actor.caption('字幕のテスト', 200);
  await actor.shot('手順1_送信の前');
  await actor.click(page.locator('#send'));
  await expect(page.locator('#result')).toHaveText('応答 201');
  await actor.waitUntil(async () => true, '待ち時間の表示');
  noteUnchecked('ほかのブラウザ');
  noteObserved('偽のサイトなので見た目は確かめない');
  await actor.shot('期待結果_応答201');
});

stg('TC2: 準備が崩れていたら未実施（準備待ち）', async ({ actor }) => {
  await actor.goto('/');
  await prepared('送信の結果の欄がある', async () => {
    await expect((await actor.page()).locator('#no-such')).toBeVisible({ timeout: 500 });
  });
});

stg('TC3: 要確認の印があれば要確認', async ({ actor }) => {
  await actor.goto('/');
  needsConfirmation('送信の後の文言はどれが正しいか', '「応答 201」なら PASS、ほかなら FAIL');
});

prod('TC4: 本番では書き込みと外への移動を止め、テストを失敗にする', async ({ actor }) => {
  kit.fail(true, '止めた通信があるので、後片付けで失敗になるのが正しい');
  await actor.goto('/');
  const page = await actor.page();
  await actor.click(page.locator('#send'));
  await expect(page.locator('#result')).toHaveText('失敗');
  await page.locator('#out').click();
  await page.waitForTimeout(300);
  expect(page.url()).toContain(HOST);
});

kit('実行不能は理由と根拠の両方が要る', () => {
  expect(() => notExecutable('本番に機能が無い', '')).toThrow('実行不能の根拠 は必須');
  expect(() => notExecutable('', '根拠')).toThrow('実行不能の理由 は必須');
});

kit('判定案の区分', () => {
  expect(judge('passed', []).verdict).toBe('PASS');
  expect(judge('passed', [{ type: 'needsConfirmation' }]).verdict).toBe('要確認');
  expect(judge('failed', []).verdict).toBe('FAIL');
  expect(judge('skipped', [{ type: 'preparationBroken' }]).verdict).toBe('未実施（準備待ち）');
  expect(judge('skipped', [{ type: 'notExecutable' }]).verdict).toBe('実行不能');
  expect(judge('skipped', [{ type: 'waitingExternal' }]).verdict).toBe('未実施（外部連携待ち）');
  expect(judge('skipped', [{ type: 'waitingAdmin' }]).verdict).toBe('未実施（管理操作待ち）');
  expect(judge('failed', [{ type: 'policyViolation' }]).verdict).toBe('要確認');
  expect(judge('skipped', []).verdict).toBe('未実施');
});

kit('証跡の振り分けと判定案', () => {
  const read = (p: string) => JSON.parse(fs.readFileSync(p, 'utf8'));
  // TC1: 期待結果まで通ったので直下
  const tc1 = path.join(ROOT, 'TC1');
  const v1 = read(path.join(tc1, 'verdict.json'));
  expect(v1.verdict).toBe('PASS');
  expect(fs.existsSync(path.join(tc1, 'video.webm'))).toBe(true);
  expect(v1.shots).toEqual(['01_手順1_送信の前.png', '02_期待結果_応答201.png']);
  for (const s of v1.shots) expect(fs.existsSync(path.join(tc1, s))).toBe(true);
  const net = read(path.join(tc1, 'network.json'));
  expect(net).toContainEqual(expect.objectContaining({ method: 'POST', status: 201, url: `http://${HOST}/api/echo` }));
  expect(fs.readFileSync(path.join(tc1, 'urls.txt'), 'utf8')).not.toContain('secret-value');
  // TC2〜TC4: NG/ に実行 ID 付きで置く
  const ng = (tc: string) => {
    const dir = path.join(ROOT, tc, 'NG');
    const [one] = fs.readdirSync(dir);
    return read(path.join(dir, one, 'verdict.json'));
  };
  expect(ng('TC2').verdict).toBe('未実施（準備待ち）');
  const v3 = read(path.join(ROOT, 'TC3', 'verdict.json'));
  expect(v3.verdict).toBe('要確認');
  const v4 = ng('TC4');
  expect(v4.verdict).toBe('要確認');
  expect(v4.violations.map((x: { reason: string }) => x.reason)).toEqual(['本番での書き込み（POST）', `許可していないホストへの移動（example.com）`]);
  // 判定案の一覧
  const r = spawnSync(process.execPath, [path.join(__dirname, '..', 'scripts', 'summary.mjs'), __dirname, envName()], { encoding: 'utf8' });
  expect(r.status, r.stderr).toBe(0);
  const [md] = fs.readdirSync(path.join(ROOT, 'summary'));
  const text = fs.readFileSync(path.join(ROOT, 'summary', md), 'utf8');
  expect(text).toContain('| TC1 |');
  expect(text).toContain('| PASS |');
  expect(text).toContain('- TC3: 送信の後の文言はどれが正しいか');
  expect(text).toContain('- TC1: 偽のサイトなので見た目は確かめない');
});
