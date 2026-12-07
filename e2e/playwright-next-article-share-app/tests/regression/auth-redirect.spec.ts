import { test, expect } from '../../fixtures';

// 台帳では本番も自動（@smoke）だが、本番の固定テストアカウントが無いため当面はステージングのみ。
// loggedInPage で /login と /signup を開き、/articles にリダイレクトされて、ログイン後の画面（ログアウトボタン）が出て、
// パスワードの入力欄（ログイン・新規登録のフォーム）が無いことを確かめる。
// 台帳の期待結果は「遷移先は仕様を確認」なので、2026-12-08 のステージングの挙動（どちらも /articles）に合わせた。
// ログインしていないときにフォームが出ること（肯定の確認）は、/login は AUTH-003（tests/smoke/auth.spec.ts）、
// /signup は AUTH-004・005（tests/regression/signup*.spec.ts）で見ている
for (const path of ['/login', '/signup']) {
  test(`[AUTH-009] ログイン済みで ${path} を開くとログイン後の画面へ遷移する`, async ({ loggedInPage: page }) => {
    await page.goto(path);
    await page.waitForURL((url) => url.pathname === '/articles');
    await expect(page.getByRole('button', { name: 'ログアウト', exact: true })).toBeVisible();
    await expect(page.locator('input[type="password"]')).toHaveCount(0);
  });
}
