import { test, expect } from '../../fixtures';
import { logout, submitLogin } from '../../helpers/auth';

// 台帳では本番も自動（@smoke）だが、本番の固定テストアカウントがまだ無いため、当面はステージングだけで流す。
// loggedInPage で登録した使い捨てユーザーを一度ログアウトさせ、ログインし直す（後片付けで退会）。
// 固定アカウントが用意できたら、それを使う @smoke 版を tests/smoke/ に足す
test('[AUTH-007] メールアドレスとパスワードでログインできる', async ({ loggedInPage: page, testUser }) => {
  await logout(page);

  await submitLogin(page, testUser);

  // ログイン後の画面（記事一覧）に遷移する。/articles は認証必須なので、ここに居られること自体がログイン状態の確認になる
  await expect(page).toHaveURL(/\/articles$/);
  // ヘッダーがログイン中の表示（ログアウトボタン）になっている
  await expect(page.getByRole('button', { name: 'ログアウト', exact: true })).toBeVisible();
});
