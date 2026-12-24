// 書き込み系テストの fixture。Playwright 版（e2e/playwright-next-article-share-app/fixtures/index.ts）に合わせる。#125 の No. 4・5
import { readFileSync } from 'node:fs';
import { test as base } from '@e2e-dev/web';
import type { App, Screen } from 'e2e';
import type { Browser } from '@e2e-dev/web';
import { createTestUser, signup, tryLogin, withdraw, type TestUser } from './helpers/auth.ts';

/**
 * 書き込み系テストを流してよいホスト。ここに無いホスト（本番など）では書き込み系テストをスキップする（許可制）。
 * Playwright のプロジェクトの environments.json（local / stg）から作り、二重に持たない。
 * 本番は environments.json にも、ここにも足さない。
 */
const environments: Record<string, string> = JSON.parse(
  readFileSync(new URL('../../../e2e/playwright-next-article-share-app/environments.json', import.meta.url), 'utf8'),
);
export const WRITABLE_HOSTS = ['127.0.0.1', ...Object.values(environments).map((url) => new URL(url).hostname)];

type Fixtures = {
  /**
   * e2e- で始まる使い捨てユーザーの認証情報（登録はしない）。
   * テストが終わったら（失敗しても）、Cookie を消してログインし直し、登録済みなら退会させる。退会で記事も消える。
   */
  testUser: TestUser;
  /** testUser で新規登録し、ログイン済みにする。値は testUser と同じ */
  loggedInUser: TestUser;
};

async function cleanup(user: TestUser, app: App, screen: Screen, browser: Browser) {
  // e2e の browser にはコンテキストを新しく作る API が無いので、同じブラウザで Cookie を消してセッションを捨ててから行う
  await browser.clearCookies();
  if (await tryLogin(app, screen, user)) {
    await withdraw(app, screen, browser);
  }
}

export const test = base.extend<Fixtures>({
  testUser: async ({ app, screen, browser }, use) => {
    // Playwright 版にある「@smoke のテストでは使えない」チェックは入れていない。fixture からテストのタグを読む API が見当たらないため
    const host = new URL(app.baseUrl ?? 'http://localhost:3000').hostname;
    test.skip(!WRITABLE_HOSTS.includes(host), `${host} は書き込み許可リスト（tests/fixtures.ts）に無いため、書き込み系テストをスキップ`);

    const user = createTestUser();
    await use(user);
    await cleanup(user, app, screen, browser);
  },

  loggedInUser: async ({ app, screen, browser, testUser }, use) => {
    await signup(app, screen, browser, testUser);
    await use(testUser);
  },
});
