import { test, expect } from '../../fixtures';

// 台帳では本番も自動（@smoke）だが、/settings/profile は認証必須で本番の固定テストアカウントが無いため、
// 当面はステージングで使い捨てユーザーを使う。固定アカウントができたら書き込みなしの @smoke 版を tests/smoke/ に足す。
// 名前は使い捨てユーザーで同じ（e2e-user）なので、実行ごとにユニークなメールアドレスで「このユーザーのプロフィール」だと確かめる
test('[USR-002] プロフィール設定画面が表示される', async ({ loggedInPage: page, testUser }) => {
  await page.goto('/settings/profile');

  const main = page.getByRole('main');
  await expect(main.getByRole('heading', { name: 'プロフィール', exact: true })).toBeVisible();
  // 今のプロフィールが入力欄に入っている
  await expect(main.getByRole('textbox', { name: '名前', exact: true })).toHaveValue(testUser.name);
  await expect(main.getByRole('textbox', { name: 'メールアドレス', exact: true })).toHaveValue(testUser.email);
  await expect(main.getByRole('button', { name: '更新する', exact: true })).toBeVisible();
});
