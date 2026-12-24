// Playwright 版（e2e/playwright-next-article-share-app/tests/smoke/auth.spec.ts）と同じケースを、
// e2e の決定的な書き方（agent を使わない）で書いたもの。#125 の No. 3。読み取りだけなので本番でも流せる
import { test } from '@e2e-dev/web';
import { expect } from 'e2e';

test.describe('認証', { tags: ['smoke'] }, () => {
  test('[AUTH-001] 未ログインで認証必須ページにアクセスすると /login へリダイレクトされる', async ({ app, browser }) => {
    await app.open('/articles');

    await expect(browser).toHaveURL(/\/login(\?|$)/);
  });

  test('[AUTH-002] 誤った認証情報でログインするとエラーが表示される', async ({ app, screen }) => {
    await app.open('/login');

    await screen.getByPlaceholder('メールアドレス').fill('e2e-notexist@example.com');
    await screen.getByPlaceholder('パスワード').fill('wrongpassword');
    await screen.getByRole('button', 'ログイン').tap();

    await expect(screen.getByText('メールアドレスまたはパスワードが間違っています')).toBeVisible();
  });

  test('[AUTH-003] ログイン画面が表示される', async ({ app, screen }) => {
    await app.open('/login');

    await expect(screen.getByPlaceholder('メールアドレス')).toBeVisible();
    await expect(screen.getByPlaceholder('パスワード')).toBeVisible();
    await expect(screen.getByRole('button', 'ログイン')).toBeVisible();
  });
});
