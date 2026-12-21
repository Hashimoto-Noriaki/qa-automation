import { Browser } from '@playwright/test';
import { test, expect } from '../../fixtures';
import { createTestUser, signup, TestUser } from '../../helpers/auth';
import { createTestArticle, createArticle, openArticleFromList } from '../../helpers/article';
import { likeButton } from '../../helpers/like';

/**
 * 他人役の使い捨てユーザーを別コンテキストで登録して記事を作り、記事の URL を返す（退会で記事ごと消える）。
 * 登録を送る前に後片付けの対象にする（途中で失敗しても残さない）
 */
async function createOthersArticle(
  browser: Browser,
  baseURL: string | undefined,
  cleanupAlso: (user: TestUser) => void,
) {
  const other = createTestUser();
  cleanupAlso(other);
  const context = await browser.newContext({ baseURL });
  try {
    const otherPage = await context.newPage();
    await signup(otherPage, other);
    const article = createTestArticle();
    await createArticle(otherPage, article);
    await openArticleFromList(otherPage, article.title);
    return otherPage.url();
  } finally {
    await context.close();
  }
}

// 本番は手動（実ユーザーに通知が届くため）。
// 他人役の使い捨てユーザーを別コンテキストで登録して記事を作り（cleanupAlso で後片付け。退会で記事ごと消える）、loggedInPage でいいねする。
// 「いいね状態になる」は、ボタンにいいね済みを表す属性が無いため、数が 0→1 になり再読み込みしても 1 のままであることで確かめる
test('[LIKE-001] 他人の記事にいいねできる', async ({ loggedInPage: page, browser, baseURL, cleanupAlso }) => {
  const url = await test.step('他人役が記事を作る', () => createOthersArticle(browser, baseURL, cleanupAlso));

  await page.goto(url);
  const button = likeButton(page);

  await test.step('いいねを押すと数が 1 増える', async () => {
    await expect(button).toHaveAccessibleName('0');
    await expect(button).toBeEnabled();
    await button.click();
    // いいねは Server Actions なので、コールドスタートに備えて長めに待つ
    await expect(button).toHaveAccessibleName('1', { timeout: 30_000 });
  });

  await test.step('再読み込みしてもいいねが残っている', async () => {
    await page.reload();
    await expect(button).toHaveAccessibleName('1');
  });
});

// 本番は手動（本番への書き込みのため）。
// LIKE-001 と同じく他人役の記事に loggedInPage でいいねしてから、もう一度押して取り消す。
// 「いいねが外れる」は数が 1→0 になり、再読み込みしても 0 のままであることで確かめる
test('[LIKE-002] いいねを取り消せる', async ({ loggedInPage: page, browser, baseURL, cleanupAlso }) => {
  const url = await test.step('他人役が記事を作る', () => createOthersArticle(browser, baseURL, cleanupAlso));

  await page.goto(url);
  const button = likeButton(page);

  await test.step('いいねする', async () => {
    await expect(button).toHaveAccessibleName('0');
    await button.click();
    await expect(button).toHaveAccessibleName('1', { timeout: 30_000 });
    // 保存されてから取り消すよう、再読み込みして 1 のままであることを確かめておく
    await page.reload();
    await expect(button).toHaveAccessibleName('1');
  });

  await test.step('もう一度押すと数が 1 減る', async () => {
    await button.click();
    await expect(button).toHaveAccessibleName('0', { timeout: 30_000 });
  });

  await test.step('再読み込みしても取り消したまま', async () => {
    await page.reload();
    await expect(button).toHaveAccessibleName('0');
  });
});

// 台帳では本番も自動（@smoke、固定記事）だが、本番の固定テストアカウント・固定記事が無いため当面はステージングのみ。
// loggedInPage で自分の記事を作って開き、いいねボタンが無効（disabled）で数が 0 のままであることを確かめる。
// 読み込み前の判定でないと言えるよう、ボタンが表示され数が出ていることを先に確かめる。
// 他人の記事では押せること（肯定の確認）は LIKE-001 で見ている。
// 画面で押せないことだけを見ている。サーバー側で自分の記事にいいねできないことは、外部から叩ける API が無く確かめていない
test('[LIKE-003] 自分の記事ではいいねボタンが押せない', async ({ loggedInPage: page }) => {
  const article = createTestArticle();
  await createArticle(page, article);
  await openArticleFromList(page, article.title);
  const button = likeButton(page);

  await expect(button).toBeVisible();
  await expect(button).toHaveAccessibleName('0');
  await expect(button).toBeDisabled();
});
