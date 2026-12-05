import { test, expect } from '../../fixtures';
import { createTestUser, signup } from '../../helpers/auth';
import { createTestArticle, createArticle, openArticleFromList } from '../../helpers/article';

// 本番は手動（2 ユーザーが必要で、本番への書き込みになるため）。ステージングで担保する。
// A は loggedInPage の使い捨てユーザーで、記事を作る。B は別コンテキストで登録し（cleanupAlso で後片付け）、A の記事にいいねする。
// A の画面でベルに未読数が出て、ベルから開く通知一覧（ヘッダーのパネル）にいいねの通知があることを確かめる。
// 使い捨てユーザーは名前がどちらも e2e-user なので、通知は「リンク先がこの記事であること」で見分ける
test('[NTF-001] 他ユーザーのいいねで通知が届き、ベルに未読数が出る', async ({
  loggedInPage: page,
  browser,
  baseURL,
  cleanupAlso,
}) => {
  const article = createTestArticle();
  await createArticle(page, article);
  await openArticleFromList(page, article.title);
  const articlePath = new URL(page.url()).pathname;

  await test.step('B が A の記事にいいねする', async () => {
    const other = createTestUser();
    // 登録を送る前に後片付けの対象にする（途中で失敗しても残さない）
    cleanupAlso(other);
    const context = await browser.newContext({ baseURL });
    try {
      const otherPage = await context.newPage();
      await signup(otherPage, other);
      await otherPage.goto(articlePath);
      // いいねボタンは、いいね数がそのままボタンの名前になっている
      const likeButton = otherPage.getByRole('article').getByRole('button', { name: /^\d+$/ });
      await expect(likeButton).toHaveAccessibleName('0');
      await likeButton.click();
      // 押した結果が保存されたことを、数が 1 になることで待つ（Server Actions のコールドスタートに備えて長め）
      await expect(likeButton).toHaveAccessibleName('1', { timeout: 30_000 });
    } finally {
      await context.close();
    }
  });

  await page.reload();
  const bell = page.getByRole('banner').getByRole('button', { name: '通知', exact: true });

  await test.step('ベルに未読数が出る', async () => {
    // 未読数はベルの中のバッジ。読み込み後に少し遅れて出る。A は登録したばかりなので、未読はこの 1 件だけ
    await expect(bell.locator('span')).toHaveText('1');
  });

  await test.step('通知一覧にいいねの通知がある', async () => {
    await bell.click();
    await expect(page.getByRole('banner').getByRole('heading', { name: '通知', exact: true })).toBeVisible();
    const notification = page
      .getByRole('banner')
      .locator(`a[href="${articlePath}"]`)
      .filter({ hasText: 'さんがあなたの記事にいいねしました' });
    await expect(notification).toBeVisible();
  });
});
