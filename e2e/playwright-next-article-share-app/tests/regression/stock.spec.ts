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

// 本番は手動（本番への書き込みのため）。
// STK-001 と同じく自分の記事をストックし、/stocks に出ることを確かめてから記事に戻ってもう一度押す。
// ボタンが「ストック」に戻ること、/stocks からこの記事のカードが消えることを確かめる（このユーザーのストックはこれだけなので「ストックした記事はありません」も出る）
test('[STK-002] ストックを解除できる', async ({ loggedInPage: page }) => {
  const article = createTestArticle();
  await createArticle(page, article);
  await openArticleFromList(page, article.title);
  const articlePath = new URL(page.url()).pathname;
  const button = stockButton(page);

  await test.step('ストックして /stocks に出ることを確かめる', async () => {
    await button.click();
    await expect(button).toHaveAccessibleName('ストック済み', { timeout: 30_000 });
    await page.goto('/stocks');
    await expect(stockedCard(page, articlePath)).toBeVisible();
  });

  await test.step('もう一度押すとストックが外れる', async () => {
    await page.goto(articlePath);
    await expect(button).toHaveAccessibleName('ストック済み');
    await button.click();
    await expect(button).toHaveAccessibleName('ストック', { timeout: 30_000 });
  });

  await test.step('/stocks から消える', async () => {
    await page.goto('/stocks');
    await expect(stocksHeading(page)).toBeVisible();
    await expect(page.getByText('ストックした記事はありません', { exact: true })).toBeVisible();
    await expect(stockedCard(page, articlePath)).toHaveCount(0);
  });
});
