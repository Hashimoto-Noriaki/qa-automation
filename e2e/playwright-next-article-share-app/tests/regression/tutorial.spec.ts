import { test, expect } from '../../fixtures';

// 台帳では本番も自動（@smoke）だが、/tutorial は認証必須（未ログインでは /login?callbackUrl=… へリダイレクト）で、
// 本番の固定テストアカウントが無いため当面はステージングのみ。
// loggedInPage で /tutorial を開き、/tutorial に留まって、使い方ガイドの h1 と 4 つのステップの見出しが出ることを確かめる。
// 見出しの絵文字は変わりやすいので、「Step N.」で始まる h2 が 4 つあることで見る。
// 固定アカウントができたら書き込みなしの @smoke 版を tests/smoke/ に足す
test('[STC-003] チュートリアルページが表示される', async ({ loggedInPage: page }) => {
  const response = await page.goto('/tutorial');
  expect(response?.status()).toBe(200);
  await expect(page).toHaveURL(/\/tutorial$/);
  await expect(page.getByRole('heading', { level: 1, name: /使い方ガイド$/ })).toBeVisible();
  await expect(page.getByRole('heading', { level: 2, name: /Step [1-4]\./ })).toHaveCount(4);
});
