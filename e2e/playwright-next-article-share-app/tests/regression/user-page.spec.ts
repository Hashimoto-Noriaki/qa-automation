import { test, expect } from '../../fixtures';
import { createTestUser, signup } from '../../helpers/auth';
import { createTestArticle, createArticle } from '../../helpers/article';

// 台帳では本番も自動（@smoke、固定アカウント）だが、本番の固定テストアカウントが無いため当面はステージングのみ。
// 他人役の使い捨てユーザーを別コンテキストで登録して記事を 1 件投稿し（cleanupAlso で後片付け。退会で記事ごと消える）、
// ヘッダーのメニューの「プロフィール」から自分のユーザーページ（/users/{id}）の URL を取る。
// loggedInPage でその URL を開き、名前・「投稿記事数: 1」・この記事へのリンクのカード（タイトル付き）が出ることを確かめる。
// 名前は使い捨てユーザーで同じ（e2e-user）なので、誰のページかは記事のリンクで見分ける。
// 固定アカウントができたら、書き込みなしの @smoke 版（件数は決まらないので名前と見出し「投稿した記事」で確認）を tests/smoke/ に足す
test('[USR-001] ユーザーページに投稿記事が表示される', async ({
  loggedInPage: page,
  browser,
  baseURL,
  cleanupAlso,
}) => {
  const article = createTestArticle();

  const { userPagePath, articlePath } =
    await test.step('他人役が記事を投稿し、自分のユーザーページの URL を取る', async () => {
      const other = createTestUser();
      // 登録を送る前に後片付けの対象にする（途中で失敗しても残さない）
      cleanupAlso(other);
      const context = await browser.newContext({ baseURL });
      try {
        const otherPage = await context.newPage();
        await signup(otherPage, other);
        await createArticle(otherPage, article);
        const card = otherPage
          .getByRole('link')
          .filter({ has: otherPage.getByRole('heading', { name: article.title, exact: true }) });
        const articlePath = await card.getAttribute('href');
        // null のまま後の a[href="null"] で探して原因が分かりにくくならないよう、ここで確かめる
        // eslint-disable-next-line playwright/prefer-web-first-assertions -- 後で使うリンク先の値を確かめている（要素の状態の検証ではない）
        expect(articlePath).toBeTruthy();
        await otherPage.getByRole('banner').getByRole('button', { name: /▼$/ }).click();
        await otherPage.getByRole('banner').getByRole('link', { name: 'プロフィール', exact: true }).click();
        await otherPage.waitForURL(/\/users\/[^/]+$/);
        return { userPagePath: new URL(otherPage.url()).pathname, articlePath };
      } finally {
        await context.close();
      }
    });

  await test.step('別のユーザーでユーザーページを開くと、名前と投稿記事が出る', async () => {
    await page.goto(userPagePath);
    const main = page.getByRole('main');
    await expect(main.getByRole('heading', { name: 'e2e-user', exact: true, level: 1 })).toBeVisible();
    await expect(main.getByText('投稿記事数: 1', { exact: true })).toBeVisible();
    await expect(main.getByRole('heading', { name: '投稿した記事', exact: true, level: 2 })).toBeVisible();
    const card = main.locator(`a[href="${articlePath}"]`);
    await expect(card).toBeVisible();
    await expect(card.getByRole('heading', { name: article.title, exact: true })).toBeVisible();
  });
});
