import { test, expect } from '../../fixtures';

// 台帳では本番も自動（@smoke）だが、本番の固定テストアカウントがまだ無いため、当面はステージングだけで流す。
// loggedInPage で登録した使い捨てユーザーで確認する（後片付けで退会）。
// 台帳の期待結果は「遷移先は仕様を確認」。ステージングの実際の挙動（ログイン後の画面 = /articles）に合わせている。
// 固定アカウントが用意できたら、それを使う @smoke 版を tests/smoke/ に足す
test('[AUTH-009] ログイン済みでログイン・新規登録画面を開くとログイン後の画面へ遷移する', async ({ loggedInPage: page }) => {
  for (const path of ['/login', '/signup']) {
    await test.step(`${path} を開くと /articles へ遷移する`, async () => {
      await page.goto(path);
      await expect(page).toHaveURL(/\/articles$/);
      // ログイン・新規登録のフォームは表示されない
      await expect(page.getByPlaceholder('パスワード')).toHaveCount(0);
    });
  }
});
