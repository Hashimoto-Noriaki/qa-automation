import { test, expect } from '../../fixtures';
import { createTestArticle, createArticle, openArticleFromList, TestArticle } from '../../helpers/article';
import { Page } from '@playwright/test';

// 記事の CRUD（ART-002・003・005・006）。どれも書き込みがあるため、ステージングだけで流す。
// 記事は各テストで loggedInPage の使い捨てユーザーが作る。途中で失敗して記事が残っても、testUser の退会で記事ごと削除される

/** 記事一覧のカード（<a><article><h2>タイトル</h2>…）のうち、指定したタイトルのもの */
function articleCard(page: Page, title: string) {
  return page.getByRole('article').filter({ has: page.getByRole('heading', { name: title, exact: true }) });
}

/** 本文の最後の行（実行ごとにユニークな ID を含む） */
function bodyLastLine(article: TestArticle) {
  return article.body.split('\n').at(-1)!;
}

// ART-002 は台帳では本番も自動（@smoke、固定記事を開く）だが、本番の固定テストアカウント・固定記事が無いため、
// 当面はステージングで記事を作って開く。固定記事ができたら @smoke 版を tests/smoke/ に足す
test('[ART-002] 一覧から記事詳細を開ける', async ({ loggedInPage: page, testUser }) => {
  const article = createTestArticle();
  await createArticle(page, article);

  await openArticleFromList(page, article.title);

  // 記事詳細（タイトル・本文・投稿者）が表示される
  await expect(page.getByRole('heading', { name: article.title, exact: true })).toBeVisible();
  await expect(page.getByText(bodyLastLine(article))).toBeVisible();
  await expect(page.getByText(`投稿者: ${testUser.name}`)).toBeVisible();
});

test('[ART-003] 記事を投稿でき、一覧と詳細に表示される', async ({ loggedInPage: page }) => {
  const article = createTestArticle();

  await test.step('投稿すると一覧に表示される', async () => {
    // 台帳の期待結果は「詳細に遷移」だが、ステージングでは投稿後に一覧（/articles）へ遷移する。実際の挙動に合わせている
    await createArticle(page, article);
    await expect(page).toHaveURL(/\/articles$/);
    await expect(articleCard(page, article.title)).toBeVisible();
  });

  await test.step('詳細に表示される', async () => {
    await articleCard(page, article.title).click();
    await page.waitForURL(/\/articles\/[^/]+$/);
    await expect(page.getByRole('heading', { name: article.title, exact: true })).toBeVisible();
    await expect(page.getByText(bodyLastLine(article))).toBeVisible();
  });
});

test('[ART-005] 記事を編集できる', async ({ loggedInPage: page }) => {
  const article = createTestArticle();
  const updatedTitle = `${article.title}-edited`;
  await createArticle(page, article);
  await openArticleFromList(page, article.title);

  await page.getByRole('link', { name: '編集', exact: true }).click();
  await page.waitForURL(/\/articles\/[^/]+\/edit$/);
  await page.getByPlaceholder('タイトルを入力してください').fill(updatedTitle);
  await page.locator('button').filter({ hasText: '更新する' }).click();

  // 詳細に変更後の内容が表示される
  await page.waitForURL(/\/articles\/[^/]+$/);
  await expect(page.getByRole('heading', { name: updatedTitle, exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: article.title, exact: true })).toHaveCount(0);
});

test('[ART-006] 記事を削除できる', async ({ loggedInPage: page }) => {
  const article = createTestArticle();
  await createArticle(page, article);
  await openArticleFromList(page, article.title);
  const detailUrl = page.url();

  // 確認ダイアログ（confirm）で削除する
  // ハンドラーの中で expect すると失敗がテストに伝わらないため、文言は控えておいて後で確認する
  let dialogMessage: string | undefined;
  page.once('dialog', async (dialog) => {
    dialogMessage = dialog.message();
    await dialog.accept();
  });
  await page.getByRole('button', { name: '削除', exact: true }).click();

  await test.step('一覧から消える', async () => {
    await page.waitForURL(/\/articles$/);
    expect(dialogMessage).toBe('本当に削除しますか？');
    await expect(articleCard(page, article.title)).toHaveCount(0);
  });

  await test.step('詳細 URL にアクセスできない（404）', async () => {
    const response = await page.goto(detailUrl);
    expect(response?.status()).toBe(404);
    await expect(page.getByRole('heading', { name: article.title, exact: true })).toHaveCount(0);
  });
});
