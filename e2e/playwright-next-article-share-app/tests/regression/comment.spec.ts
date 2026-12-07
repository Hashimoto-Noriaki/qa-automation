import { test, expect } from '../../fixtures';
import { createTestArticle, createArticle, openArticleFromList } from '../../helpers/article';
import { commentItem, commentSection, createTestComment, postComment } from '../../helpers/comment';

// 本番は手動（記事の投稿者に通知が届くため）。
// 自分の記事にコメントする（記事は testUser の後片付けの退会で一緒に消える）。
// 投稿直後の一覧に出るだけでなく、再読み込みしても残ることで保存されたことを確かめる
test('[CMT-001] 記事にコメントを投稿できる', async ({ loggedInPage: page }) => {
  const article = createTestArticle();
  await createArticle(page, article);
  await openArticleFromList(page, article.title);
  const body = createTestComment();

  await test.step('コメントを投稿すると一覧に出る', async () => {
    await expect(commentSection(page).getByRole('heading', { name: /^コメント/ })).toHaveText('コメント (0)');
    await postComment(page, body);
    await expect(commentItem(page, body)).toBeVisible();
    await expect(commentSection(page).getByRole('heading', { name: /^コメント/ })).toHaveText('コメント (1)');
  });

  await test.step('再読み込みしても残っている', async () => {
    await page.reload();
    await expect(commentItem(page, body)).toBeVisible();
  });
});
