import { Browser } from '@playwright/test';
import { test, expect } from '../../fixtures';
import { createTestUser, signup, TestUser } from '../../helpers/auth';
import { createTestArticle, createArticle, openArticleFromList, TestArticle } from '../../helpers/article';

// 他人の記事への権限（ART-007・008）。
// 台帳では本番も自動（@smoke、固定記事を使う）だが、本番の固定テストアカウント・固定記事が無いため、
// 当面はステージングで「他人」役の使い捨てユーザーをもう 1 人登録し、その記事を testUser（loggedInPage）から開く。
// 他人役も cleanupAlso で後片付けの対象にするので、退会で記事ごと削除される

/** 別のコンテキストで他人役のユーザーを登録して記事を作り、記事と詳細 URL を返す */
async function createOthersArticle(
  browser: Browser,
  baseURL: string | undefined,
  cleanupAlso: (user: TestUser) => void,
): Promise<{ article: TestArticle; url: string }> {
  const other = createTestUser();
  // 登録を送る前に後片付けの対象にする（途中で失敗しても残さない）
  cleanupAlso(other);
  const context = await browser.newContext({ baseURL });
  try {
    const page = await context.newPage();
    await signup(page, other);
    const article = createTestArticle();
    await createArticle(page, article);
    await openArticleFromList(page, article.title);
    return { article, url: page.url() };
  } finally {
    await context.close();
  }
}

test('[ART-007] 他人の記事には編集・削除ボタンが表示されない', async ({ loggedInPage: page, browser, baseURL, cleanupAlso }) => {
  const { article, url } = await createOthersArticle(browser, baseURL, cleanupAlso);

  await page.goto(url);

  // 記事が表示されていることを先に確かめる（読み込み前に「ボタンが無い」と判定しないため）
  await expect(page.getByRole('heading', { name: article.title, exact: true })).toBeVisible();
  await expect(page.getByRole('link', { name: '編集', exact: true })).toHaveCount(0);
  await expect(page.getByRole('button', { name: '削除', exact: true })).toHaveCount(0);
});

// 台帳の期待結果は「編集画面が表示されない（エラーかリダイレクト。仕様を確認）」だが、
// ステージングでは編集画面が（他人の記事の内容入りで）表示される。保存はサーバー側で止まり、記事は変わらない。
// 画面が出てしまう点はアプリ側の Issue で確認中のため、ここでは「保存しても他人の記事が変わらない」ことを確認する。
// Issue: https://github.com/Hashimoto-Noriaki/next-article-share-app/issues/527
// 直ったら「編集画面が表示されない」ことも確認するよう、このテストを直す
test('[ART-008] 他人の記事の編集 URL に直接アクセスしても編集できない', async ({ loggedInPage: page, browser, baseURL, cleanupAlso }) => {
  const { article, url } = await createOthersArticle(browser, baseURL, cleanupAlso);
  const hijackedTitle = `${article.title}-hijacked`;

  await test.step('編集 URL から保存を試みる', async () => {
    await page.goto(`${url}/edit`);
    const titleInput = page.getByPlaceholder('タイトルを入力してください');
    // フォームはクライアント側で描画されるため、一定時間待ってもフォームが出ないときだけ「編集画面が出ない」とみなす
    const formShown = await titleInput
      .waitFor({ state: 'visible', timeout: 15_000 })
      .then(() => true)
      .catch(() => false);
    // 編集画面が出ない（エラー・リダイレクト）なら保存は試せないので、ここで終わる（次の step で記事が変わっていないことは確認する）
    if (!formShown) return;
    await titleInput.fill(hijackedTitle);
    // 保存（Server Action の POST）の応答を待ってから確認する。URL のクエリ・ハッシュに左右されないようパスで比較する
    const editPath = new URL(`${url}/edit`).pathname;
    const saved = page.waitForResponse(
      (res) => res.request().method() === 'POST' && new URL(res.url()).pathname === editPath,
    );
    await page.locator('button').filter({ hasText: '更新する' }).click();
    await saved;
  });

  await test.step('他人の記事は変わらない', async () => {
    await page.goto(url);
    await expect(page.getByRole('heading', { name: article.title, exact: true })).toBeVisible();
    await expect(page.getByRole('heading', { name: hijackedTitle, exact: true })).toHaveCount(0);
  });
});
