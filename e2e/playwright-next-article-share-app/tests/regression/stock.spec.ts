import { test, expect } from '../../fixtures';
import { createTestArticle, createArticle, openArticleFromList } from '../../helpers/article';
import { stockButton, stockedCard, stocksHeading } from '../../helpers/stock';

// 本番は手動（本番への書き込みのため）。
// ストックは自分の記事でもできるので、loggedInPage で自分の記事を作ってストックする（記事は testUser の後片付けの退会で一緒に消える）。
// ボタンの名前が「ストック」→「ストック済み」に変わること、/stocks にこの記事へのリンクのカードがタイトル付きで出ることを確かめる
test('[STK-001] 記事をストックできる', async ({ loggedInPage: page }) => {
  const article = createTestArticle();
  await createArticle(page, article);
  await openArticleFromList(page, article.title);
  const articlePath = new URL(page.url()).pathname;
  const button = stockButton(page);

  await test.step('ストックを押すとストック済みになる', async () => {
    await expect(button).toHaveAccessibleName('ストック');
    await button.click();
    // ストックは Server Actions なので、コールドスタートに備えて長めに待つ
    await expect(button).toHaveAccessibleName('ストック済み', { timeout: 30_000 });
  });

  await test.step('/stocks にストックした記事が出る', async () => {
    await page.goto('/stocks');
    await expect(stocksHeading(page)).toBeVisible();
    const card = stockedCard(page, articlePath);
    await expect(card).toBeVisible();
    await expect(card.getByRole('heading', { name: article.title, exact: true })).toBeVisible();
  });
});
