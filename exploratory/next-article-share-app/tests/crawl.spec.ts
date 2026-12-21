import { test, expect, Browser, BrowserContext } from '@playwright/test';
import { config, envName, WRITABLE_HOSTS } from '../explore.config';
import { Account, createAccount, login, signup, withdraw } from '../src/auth';
import { crawl, CrawlResult } from '../src/crawler';
import { Guard } from '../src/guard';
import {
  buildPermissionTable,
  comparePermissions,
  loadPermissionBaseline,
  renderPermissions,
  savePermissions,
} from '../src/permissions';
import { compare, highCount, loadBaseline, loadResult, renderMarkdown, saveResult, toBaseline } from '../src/report';

/**
 * ロールごとに巡回する。読み取りだけ（安全装置あり）。
 * ログインのロールは、書き込み許可ホストなら使い捨てユーザーを登録して最後に退会させる。
 * それ以外（本番など）は EXPLORE_EMAIL / EXPLORE_PASSWORD があるときだけ流す。
 * 片方のロールが失敗しても、もう片方は流す（serial にしない。workers: 1 なので順番に動く）。
 *
 * 権限の表は、ログインのテストの最後に作る（使い捨てユーザーは退会させるので、ログイン状態がある間に開く必要がある）。
 * 未ログインの導線は、同じ実行（EXPLORE_RUN_ID）の未ログインの巡回結果から取る。
 */
const runId = process.env.EXPLORE_RUN_ID!;

function newGuard(baseURL: string) {
  const host = new URL(baseURL).hostname;
  return new Guard({
    allowedHosts: [host, ...config.extraAllowedHosts],
    dangerousGetPaths: config.dangerousGetPaths,
    throttle: config.throttle,
  });
}

/** ログイン（account があれば）→ 巡回 → 保存・前回比較。高の件数を返す */
async function crawlRole(
  context: BrowserContext,
  guard: Guard,
  baseURL: string,
  role: string,
  startPaths: string[],
  account: Account | null,
) {
  if (account) {
    const page = await context.newPage();
    await guard.withWrites(() => login(page, account));
    await page.close();
  }
  const result = await crawl(context, guard, { baseURL, role, startPaths, config });
  const env = envName(baseURL);
  const baseline = loadBaseline(env, role);
  const diff = baseline ? compare(baseline, toBaseline(result)) : null;
  const markdown = renderMarkdown(result, diff, env);
  saveResult(env, runId, result, markdown);
  await test.info().attach(`${role}.md`, { body: markdown, contentType: 'text/markdown' });
  expect.soft(highCount(result, diff), `高の検知があります（results/${env}/latest/${role}.md）`).toBe(0);
  return result;
}

async function permissionTable(
  browser: Browser,
  baseURL: string,
  user: { context: BrowserContext; guard: Guard; crawl: CrawlResult },
) {
  const env = envName(baseURL);
  const anonGuard = newGuard(baseURL);
  const anonContext = await anonGuard.newContext(browser, { baseURL });
  try {
    const table = await buildPermissionTable(
      [
        { role: 'anonymous', context: anonContext, guard: anonGuard, crawl: loadResult(env, runId, 'anonymous') },
        { role: 'user', context: user.context, guard: user.guard, crawl: user.crawl },
      ],
      config,
    );
    const prev = loadPermissionBaseline(env);
    const changes = prev ? comparePermissions(prev, table) : null;
    const markdown = renderPermissions(table, changes, env);
    savePermissions(env, runId, table, markdown);
    await test.info().attach('permissions.md', { body: markdown, contentType: 'text/markdown' });
    expect.soft(table.candidates, `権限漏れの候補があります（results/${env}/latest/permissions.md）`).toHaveLength(0);
  } finally {
    await anonContext.close();
  }
}

test('未ログインで巡回する', async ({ browser, baseURL }) => {
  test.setTimeout(config.budgetMs + 180_000);
  const guard = newGuard(baseURL!);
  const context = await guard.newContext(browser, { baseURL });
  try {
    await crawlRole(context, guard, baseURL!, 'anonymous', ['/', '/login', '/signup'], null);
  } finally {
    await context.close();
  }
});

test('ログインして巡回し、権限の表を作る', async ({ browser, baseURL }) => {
  test.setTimeout(config.budgetMs + 360_000);
  const host = new URL(baseURL!).hostname;
  // 使い捨てユーザーは書き込み許可ホストでだけ作る。本番などでは渡された既存のアカウントでログインだけする
  const temporary = WRITABLE_HOSTS.includes(host);
  if (!temporary) {
    test.skip(
      !process.env.EXPLORE_EMAIL || !process.env.EXPLORE_PASSWORD,
      `${host} は書き込み許可ホストではないため、EXPLORE_EMAIL / EXPLORE_PASSWORD が必要`,
    );
  }
  const account: Account = temporary
    ? createAccount()
    : { email: process.env.EXPLORE_EMAIL!, password: process.env.EXPLORE_PASSWORD! };

  // 登録も try の中に入れる。登録は届いたのに画面の遷移を待ちきれなかった場合も、finally で退会させる
  let failed = true;
  try {
    if (temporary) await signup(browser, baseURL!, account);
    const guard = newGuard(baseURL!);
    const context = await guard.newContext(browser, { baseURL });
    try {
      const result = await crawlRole(context, guard, baseURL!, 'user', ['/articles', '/'], account);
      await permissionTable(browser, baseURL!, { context, guard, crawl: result });
    } finally {
      await context.close();
    }
    failed = false;
  } finally {
    if (temporary) {
      try {
        await withdraw(browser, baseURL!, account);
      } catch (e) {
        const message = `使い捨てユーザーの退会に失敗しました。ステージングに残っている可能性があります（${account.email}）: ${e instanceof Error ? e.message : String(e)}`;
        // 本体がもう失敗しているなら、元のエラーを隠さないようにログだけ出す。本体が通っていれば失敗にする
        if (failed) console.error(message);
        // eslint-disable-next-line no-unsafe-finally -- 本体が通ったときだけ投げるので、元のエラーは隠れない（上の説明）
        else throw new Error(message, { cause: e });
      }
    }
  }
});
