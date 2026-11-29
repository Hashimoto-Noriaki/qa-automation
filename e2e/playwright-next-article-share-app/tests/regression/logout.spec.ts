import { test, expect } from '../../fixtures';

// 台帳では本番も自動（@smoke）だが、本番の固定テストアカウントがまだ無いため、当面はステージングだけで流す。
// loggedInPage で登録した使い捨てユーザーでログアウトする（後片付けで退会）。
// 固定アカウントが用意できたら、それを使う @smoke 版を tests/smoke/ に足す
test('[AUTH-008] ログアウトできる', async ({ loggedInPage: page }) => {
  // ログアウトボタンは記事一覧のヘッダーにある
  await page.goto('/articles');
  await page.getByRole('button', { name: 'ログアウト', exact: true }).click();

  await test.step('未ログイン状態になる', async () => {
    await expect(page).toHaveURL(/\/login(\?|$)/);
    await expect(page.getByRole('button', { name: 'ログアウト', exact: true })).toHaveCount(0);
  });

  await test.step('認証必須ページにアクセスすると /login へリダイレクトされる', async () => {
    await page.goto('/articles');
    await expect(page).toHaveURL(/\/login(\?|$)/);
  });
});
