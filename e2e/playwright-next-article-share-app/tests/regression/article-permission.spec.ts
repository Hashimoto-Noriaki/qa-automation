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

test('[ART-007] 他人の記事には編集・削除ボタンが表示されない', async ({
  loggedInPage: page,
  browser,
  baseURL,
  cleanupAlso,
}) => {
  const { article, url } = await createOthersArticle(browser, baseURL, cleanupAlso);

  await page.goto(url);

  // 記事が表示されていることを先に確かめる（読み込み前に「ボタンが無い」と判定しないため）
  await expect(page.getByRole('heading', { name: article.title, exact: true })).toBeVisible();
  await expect(page.getByRole('link', { name: '編集', exact: true })).toHaveCount(0);
  await expect(page.getByRole('button', { name: '削除', exact: true })).toHaveCount(0);
});

// 他人の記事の編集 URL を直接開くと 404 になり、編集フォームが出ないことを確かめる。
// 自動化した時点（2026-11-30）のステージングでは、他人の記事の内容入りで編集画面が表示されていた（保存はサーバー側で止まっていた）。
// app#535 で投稿者本人でなければ 404 にするよう直り、2026-12-13 にステージングで確かめた。
// Issue: https://github.com/Hashimoto-Noriaki/next-article-share-app/issues/527
// 保存がサーバー側で止まることは、編集画面が出なくなって外からは試せないため見ていない（外部から叩ける API が無い）
test('[ART-008] 他人の記事の編集 URL に直接アクセスしても編集できない', async ({
  loggedInPage: page,
  browser,
  baseURL,
  cleanupAlso,
}) => {
  const { article, url } = await createOthersArticle(browser, baseURL, cleanupAlso);

  const response = await page.goto(`${url}/edit`);
  // 他の確認で画面が遷移・再描画される前に、レスポンスの本文を取っておく
  const html = await response!.text();
  expect(response?.status()).toBe(404);
  await expect(page.getByText('This page could not be found.')).toBeVisible();
  await expect(page.getByPlaceholder('タイトルを入力してください')).toHaveCount(0);
  // 404 の HTML（RSC のペイロードを含む）に他人の記事の内容が入っていないこと。
  // 本文は改行入りで HTML 内ではエスケープされうるため、実行ごとにユニークなタイトルで照合する。
  // タイトル（e2e-記事-<id>）には HTML でエスケープされる文字（& < > "）が無いので、そのまま includes で照合できる。
  // createTestArticle のタイトルにそれらを入れる場合は、照合の仕方を見直すこと
  expect(html.includes(article.title), 'HTML に他人の記事のタイトルが含まれる').toBe(false);
});
