// Playwright 版（tests/regression/login.spec.ts）と同じケース。#125 の No. 4
// 使い捨てユーザーで新規登録 → ログアウト → ログインし直す。後片付け（退会）は fixture が行う
import { expect } from 'e2e';
import { test } from '../fixtures.ts';
import { logout, submitLogin } from '../helpers/auth.ts';

test.describe('ログイン', () => {
  test('[AUTH-007] メールアドレスとパスワードでログインできる', async ({ app, screen, browser, loggedInUser }) => {
    await logout(app, screen, browser);

    await submitLogin(app, screen, loggedInUser);

    // /articles は認証必須なので、ここに居られること自体がログイン状態の確認になる
    await expect(browser).toHaveURL(/\/articles$/);
    await expect(screen.getByRole('button', 'ログアウト')).toBeVisible();
  });
});
