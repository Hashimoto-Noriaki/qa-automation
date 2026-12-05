import { test, expect } from '../../fixtures';
import { uniqueId } from '../../helpers/auth';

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

// 本番は手動（他の利用者にも見える情報が変わるため）。
// 名前は 10 文字までなので、e2e- に実行ごとの英数字（6 文字まで）を付ける。メールアドレスは変えない（後片付けの退会は登録したメールアドレスでログインして行うため）。
// 名前を変えたユーザーも testUser の後片付けで退会する
test('[USR-003] プロフィールを編集できる', async ({ loggedInPage: page }) => {
  const newName = `e2e-${uniqueId().split('-').at(-1)}`;

  await test.step('名前を変えて保存する', async () => {
    await page.goto('/settings/profile');
    const main = page.getByRole('main');
    await main.getByRole('textbox', { name: '名前', exact: true }).fill(newName);
    await main.getByRole('button', { name: '更新する', exact: true }).click();
    // 保存は Server Actions なので、コールドスタートに備えて長めに待つ
    await expect(main.getByText('プロフィールを更新しました')).toBeVisible({ timeout: 30_000 });
  });

  await test.step('ユーザーページに変更が反映される', async () => {
    // ヘッダーのメニュー（名前 ▼）の「プロフィール」から自分のユーザーページを開く
    await page.getByRole('banner').getByRole('button', { name: /▼$/ }).click();
    await page.getByRole('banner').getByRole('link', { name: 'プロフィール', exact: true }).click();
    await page.waitForURL(/\/users\/[^/]+$/);
    await expect(page.getByRole('main').getByRole('heading', { name: newName, exact: true, level: 1 })).toBeVisible();
  });
});
