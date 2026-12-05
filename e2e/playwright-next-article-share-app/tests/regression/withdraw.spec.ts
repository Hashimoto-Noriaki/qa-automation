import { test, expect } from '../../fixtures';
import { login, logout, submitLogin, withdraw } from '../../helpers/auth';

// 台帳では本番も自動（@smoke、ボタンは押さない）だが、/settings/withdraw は認証必須で本番の固定テストアカウントが無いため、
// 当面はステージングで使い捨てユーザーを使う。固定アカウントができたら書き込みなしの @smoke 版を tests/smoke/ に足す
test('[USR-005] 退会画面が表示される（退会は実行しない）', async ({ loggedInPage: page }) => {
  await page.goto('/settings/withdraw');

  const main = page.getByRole('main');
  await expect(main.getByRole('heading', { name: '退会', exact: true })).toBeVisible();
  // 退会の説明（削除されるデータ）
  await expect(main.getByText('退会すると以下のデータが削除されます：', { exact: true })).toBeVisible();
  await expect(main.getByRole('listitem')).toHaveText(['アカウント情報', '投稿した記事']);
  // ボタンは押さない
  await expect(main.getByRole('button', { name: '退会する', exact: true })).toBeEnabled();
});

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
