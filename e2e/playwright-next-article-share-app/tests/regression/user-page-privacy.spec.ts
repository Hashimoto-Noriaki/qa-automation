import { test, expect } from '../../fixtures';
import { createTestUser, signup } from '../../helpers/auth';

// 本番も自動（台帳）だが、本番の固定テストアカウントが 2 つ要るため当面はステージングのみ。
// 影響度リスト IMP-036（R1）から台帳に追加したケース。
// 他人役の使い捨てユーザー A を別コンテキストで登録し（cleanupAlso で後片付け）、ヘッダーのメニューの「プロフィール」から A の /users/{id} を取る。
// loggedInPage（B）でその URL を開き、A の名前が出ること（肯定の確認）と、A のメールアドレスが画面にも HTML（RSC のペイロードを含む）にも無いことを確かめる。
// メールアドレスの照合は大文字・小文字を区別する。createTestUser() は小文字のメールアドレスだけを作るので、アプリが表示時に大文字へ変換すると見逃す（現状はそうなっていない）。
// 本人の画面では見ていない（app#532 で、ユーザーページには本人が見ている場合もメールアドレスを出さないことにした）。
//
// 2026-12-07 時点のステージングではメールアドレスが表示されて落ちていた（next-article-share-app#531）。app#532 で直り、
// 2026-12-12 にステージングで通ることを確かめた。
test('[USR-007] 他の利用者のユーザーページにメールアドレスが表示されない', async ({
  loggedInPage: page,
  browser,
  baseURL,
  cleanupAlso,
}) => {
  const owner = createTestUser();

  const userPagePath = await test.step('A を登録し、自分のユーザーページの URL を取る', async () => {
    // 登録を送る前に後片付けの対象にする（途中で失敗しても残さない）
    cleanupAlso(owner);
    const context = await browser.newContext({ baseURL });
    try {
      const ownerPage = await context.newPage();
      await signup(ownerPage, owner);
      await ownerPage.goto('/articles');
      await ownerPage.getByRole('banner').getByRole('button', { name: /▼$/ }).click();
      await ownerPage.getByRole('banner').getByRole('link', { name: 'プロフィール', exact: true }).click();
      await ownerPage.waitForURL(/\/users\/[^/]+$/);
      return new URL(ownerPage.url()).pathname;
    } finally {
      await context.close();
    }
  });

  await test.step('B で A のユーザーページを開くと、名前は出るがメールアドレスは無い', async () => {
    const response = await page.goto(userPagePath);
    expect(response?.status()).toBe(200);
    const main = page.getByRole('main');
    await expect(main.getByRole('heading', { name: owner.name, exact: true, level: 1 })).toBeVisible();

    const html = await response!.text();

    // 画面とソースの両方を見るため、soft にして両方の結果を出す
    await expect.soft(main.getByText(owner.email)).toHaveCount(0);
    expect.soft(html.includes(owner.email), 'HTML（RSC のペイロードを含む）にメールアドレスが含まれる').toBe(false);
  });
});
