import { test, expect } from '../../fixtures';
import { createTestUser, signup } from '../../helpers/auth';
import { createTestArticle, createArticle, openArticleFromList } from '../../helpers/article';
import { commentItem, createTestComment, postComment } from '../../helpers/comment';

// 本番は対象外（他人のコメントを固定データとして用意しにくいため、ステージングで担保する）。
// 他人役の使い捨てユーザーを別コンテキストで登録し、記事とコメントを作る（cleanupAlso で後片付け。退会で記事ごと消える）。
// testUser（loggedInPage）からその記事を開き、他人のコメントに編集・削除ボタンが無いことを確かめる。
// 「ボタンが無い」が表示の不具合や読み込み前の判定でないと言えるよう、同じ記事に自分のコメントも投稿し、
// 自分のコメントには編集・削除ボタンが出ることも確かめる（priority.md 5 章: 否定の確認には肯定の確認も付ける）。
// 画面に出ないことだけを見ている。他人のコメントを直接更新・削除できないこと（サーバー側の確認）は外部から叩ける API が無く、確かめていない
test('[CMT-004] 他人のコメントは編集・削除できない', async ({ loggedInPage: page, browser, baseURL, cleanupAlso }) => {
  const othersComment = createTestComment();
  const myComment = createTestComment();

  const url = await test.step('他人役が記事を作り、コメントする', async () => {
    const other = createTestUser();
    // 登録を送る前に後片付けの対象にする（途中で失敗しても残さない）
    cleanupAlso(other);
    const context = await browser.newContext({ baseURL });
    try {
      const otherPage = await context.newPage();
      await signup(otherPage, other);
      const article = createTestArticle();
      await createArticle(otherPage, article);
      await openArticleFromList(otherPage, article.title);
      await postComment(otherPage, othersComment);
      return otherPage.url();
    } finally {
      await context.close();
    }
  });

  await page.goto(url);
  await postComment(page, myComment);

  await test.step('自分のコメントには編集・削除ボタンが出る', async () => {
    const mine = commentItem(page, myComment);
    await expect(mine.getByRole('button', { name: '編集', exact: true })).toBeVisible();
    await expect(mine.getByRole('button', { name: '削除', exact: true })).toBeVisible();
  });

  await test.step('他人のコメントには編集・削除ボタンが出ない', async () => {
    const others = commentItem(page, othersComment);
    await expect(others).toBeVisible();
    await expect(others.getByRole('button', { name: '編集', exact: true })).toHaveCount(0);
    await expect(others.getByRole('button', { name: '削除', exact: true })).toHaveCount(0);
  });
});
