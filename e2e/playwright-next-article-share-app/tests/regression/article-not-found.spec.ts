import { test, expect } from '../../fixtures';

// 台帳では本番も自動（@smoke）だが、記事詳細は認証必須（未ログインだと /login へリダイレクトされる）で、
// 本番の固定テストアカウントがまだ無いため、当面は loggedInPage でステージングだけで流す。
// 固定アカウントが用意できたら、それを使う @smoke 版を tests/smoke/ に足す
test('[ART-009] 存在しない記事 ID では 404 が表示される', async ({ loggedInPage: page }) => {
  const response = await page.goto('/articles/e2e-not-found');

  expect(response?.status()).toBe(404);
  await expect(page.getByText('This page could not be found.')).toBeVisible();
});
