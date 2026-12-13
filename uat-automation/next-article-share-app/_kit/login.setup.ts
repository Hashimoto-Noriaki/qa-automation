import fs from 'node:fs';
import path from 'node:path';
import { test } from '@playwright/test';
import { baseURL, envName, storageStatePath } from './env';
import { Policy } from './policy';
import { login } from './ui/auth';

/**
 * ログイン状態を作って .auth/<環境>.json に保存する（git 管理外）。
 * アカウントは UAT_EMAIL / UAT_PASSWORD で渡す。パスワードは AI に渡さない（uat/docs/guideline.md 7 章）。
 * 本番でも操作の制限は付けたまま、ログイン操作の間だけ書き込みを許す。
 * 録画はしない（パスワードの入力が映るため）。
 */
test('ログイン状態を作る', async ({ browser }) => {
  const env = envName();
  const email = process.env.UAT_EMAIL;
  const password = process.env.UAT_PASSWORD;
  test.skip(!email || !password, 'UAT_EMAIL と UAT_PASSWORD を設定してから流す');
  const url = baseURL(env);
  const policy = Policy.for(env, url);
  const context = await browser.newContext({ baseURL: url, serviceWorkers: 'block' });
  try {
    await policy.install(context);
    const page = await context.newPage();
    await policy.withWrites(() => login(page, email!, password!));
    if (policy.violations.length) throw new Error(`操作の制限で止めた通信がある: ${JSON.stringify(policy.violations)}`);
    const file = storageStatePath(env);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    await context.storageState({ path: file });
  } finally {
    await context.close();
  }
});
