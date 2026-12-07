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
    await expect(button).toHaveAccessibleName('ストック');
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

// 本番は対象外（ステージングで担保する）。
// 自分の記事をストックし、記事詳細を再読み込みしてもボタンが「ストック済み」のままであることを確かめる。
// 押した直後の表示だけが変わって保存されていない（画面の状態だけ切り替わる）不具合を見つけるためのケース。
// 新しいコンテキスト（同じユーザーでログインし直す）で開いても保たれることまでは見ていない
test('[STK-003] ストック状態はページを再読み込みしても保たれる', async ({ loggedInPage: page }) => {
  const article = createTestArticle();
  await createArticle(page, article);
  await openArticleFromList(page, article.title);
  const button = stockButton(page);

  await test.step('ストックする', async () => {
    await expect(button).toHaveAccessibleName('ストック');
    await button.click();
    await expect(button).toHaveAccessibleName('ストック済み', { timeout: 30_000 });
  });

  await test.step('再読み込みしてもストック済みのまま', async () => {
    await page.reload();
    await expect(page.getByRole('heading', { name: article.title, exact: true, level: 1 })).toBeVisible();
    await expect(button).toHaveAccessibleName('ストック済み');
  });
});

// 台帳では本番も自動（@smoke）だが、/stocks は認証必須で本番の固定テストアカウントが無いため当面はステージングのみ。
// 登録直後の loggedInPage（使い捨てユーザー前提でストック 0 件。fixture が既存ユーザーを使い回す形に変わったらこの前提が崩れる）で /stocks を開き、見出しと「ストックした記事はありません」が出ることを確かめる。
// 0 件の表示が出続ける不具合と区別するため、1 件ストックするとカードが出て 0 件の表示が消えることも確かめる。
// 固定アカウントができたら、書き込みなしの @smoke 版（件数は決まらないので見出しで確認）を tests/smoke/ に足す
test('[STK-004] ストック一覧が表示される', async ({ loggedInPage: page }) => {
  const empty = page.getByText('ストックした記事はありません', { exact: true });

  await test.step('0 件のときはその旨が出る', async () => {
    await page.goto('/stocks');
    await expect(stocksHeading(page)).toBeVisible();
    await expect(empty).toBeVisible();
  });

  await test.step('1 件ストックすると一覧に出て、0 件の表示が消える', async () => {
    const article = createTestArticle();
    await createArticle(page, article);
    await openArticleFromList(page, article.title);
    const articlePath = new URL(page.url()).pathname;
    await expect(stockButton(page)).toHaveAccessibleName('ストック');
    await stockButton(page).click();
    await expect(stockButton(page)).toHaveAccessibleName('ストック済み', { timeout: 30_000 });

    await page.goto('/stocks');
    await expect(stocksHeading(page)).toBeVisible();
    await expect(stockedCard(page, articlePath)).toBeVisible();
    await expect(empty).toHaveCount(0);
  });
});
