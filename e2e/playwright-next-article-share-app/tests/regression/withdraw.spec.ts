import { test, expect } from '../../fixtures';
import { login, logout, submitLogin, withdraw } from '../../helpers/auth';

// 本番は手動（固定テストアカウントを退会させないため）。
// loggedInPage で登録した使い捨てユーザーを退会させる。退会済みなら後片付けはログインに失敗して何もしない
test('[USR-006] 退会でき、退会後はログインできない', async ({ loggedInPage: page, testUser }) => {
  // 「ログインできない」が退会のせいだと言えるよう、退会前は同じ認証情報でログインできることを先に確かめる
  await test.step('退会前は同じ認証情報でログインできる', async () => {
    await logout(page);
    await login(page, testUser);
    await page.goto('/articles');
    await expect(page).toHaveURL(/\/articles$/);
  });

  await test.step('退会する', async () => {
    await withdraw(page);
    await expect(page).not.toHaveURL(/\/settings/);
  });

  await test.step('同じ認証情報でログインできない', async () => {
    await submitLogin(page, testUser);
    await expect(page.getByText('メールアドレスまたはパスワードが間違っています')).toBeVisible();
    await expect(page).toHaveURL(/\/login(\?|$)/);
  });
});
