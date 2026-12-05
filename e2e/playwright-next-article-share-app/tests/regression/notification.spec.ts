import { Browser, Page } from '@playwright/test';
import { test, expect } from '../../fixtures';
import { createTestUser, signup, TestUser } from '../../helpers/auth';
import { createTestArticle, createArticle, openArticleFromList } from '../../helpers/article';
import { createTestComment, postComment } from '../../helpers/comment';

// 通知（NTF-001〜003）。NTF-001・002 は本番は手動（2 ユーザーが必要で、本番への書き込みになるため）。ステージングで担保する。
// A は loggedInPage の使い捨てユーザーで、記事を作る。B は別コンテキストで登録し（cleanupAlso で後片付け）、A の記事に何かする。
// A の画面でベルに未読数が出て、ベルから開く通知一覧（ヘッダーのパネル）に通知があることを確かめる。
// 使い捨てユーザーは名前がどちらも e2e-user なので、通知は「リンク先がこの記事であること」で見分ける

/** A（page）が記事を作って開き、記事のパスを返す */
async function createAndOpenArticle(page: Page) {
  const article = createTestArticle();
  await createArticle(page, article);
  await openArticleFromList(page, article.title);
  return new URL(page.url()).pathname;
}

/** B を別コンテキストで登録し、記事を開いて action を行う */
async function asOtherUser(
  browser: Browser,
  baseURL: string | undefined,
  cleanupAlso: (user: TestUser) => void,
  articlePath: string,
  action: (otherPage: Page) => Promise<void>,
) {
  const other = createTestUser();
  // 登録を送る前に後片付けの対象にする（途中で失敗しても残さない）
  cleanupAlso(other);
  const context = await browser.newContext({ baseURL });
  try {
    const otherPage = await context.newPage();
    await signup(otherPage, other);
    await otherPage.goto(articlePath);
    await action(otherPage);
  } finally {
    await context.close();
  }
}

/** ヘッダーのベル（「通知」ボタン）。未読数はこの中のバッジに出る */
function bell(page: Page) {
  return page.getByRole('banner').getByRole('button', { name: '通知', exact: true });
}

/** ベルを押して通知パネルを開き、この記事へのリンクで、指定の文言を含む通知のロケーターを返す（見えることの確認は呼び出し側で行う） */
async function openPanelAndFind(page: Page, articlePath: string, text: string) {
  await bell(page).click();
  await expect(page.getByRole('banner').getByRole('heading', { name: '通知', exact: true })).toBeVisible();
  return page.getByRole('banner').locator(`a[href="${articlePath}"]`).filter({ hasText: text });
}

test('[NTF-001] 他ユーザーのいいねで通知が届き、ベルに未読数が出る', async ({
  loggedInPage: page,
  browser,
  baseURL,
  cleanupAlso,
}) => {
  const articlePath = await createAndOpenArticle(page);

  await test.step('B が A の記事にいいねする', async () => {
    await asOtherUser(browser, baseURL, cleanupAlso, articlePath, async (otherPage) => {
      // いいねボタンは、いいね数がそのままボタンの名前になっている
      const likeButton = otherPage.getByRole('article').getByRole('button', { name: /^\d+$/ });
      await expect(likeButton).toHaveAccessibleName('0');
      await likeButton.click();
      // 押した結果が保存されたことを、数が 1 になることで待つ（Server Actions のコールドスタートに備えて長め）
      await expect(likeButton).toHaveAccessibleName('1', { timeout: 30_000 });
    });
  });

  await page.reload();

  await test.step('ベルに未読数が出る', async () => {
    // 読み込み後に少し遅れて出る。A は登録したばかりなので、未読はこの 1 件だけ
    await expect(bell(page).getByText('1', { exact: true })).toBeVisible();
  });

  await test.step('通知一覧にいいねの通知がある', async () => {
    const notification = await openPanelAndFind(page, articlePath, 'さんがあなたの記事にいいねしました');
    await expect(notification).toBeVisible();
  });
});

test('[NTF-002] 他ユーザーのコメントで通知が届く', async ({ loggedInPage: page, browser, baseURL, cleanupAlso }) => {
  const articlePath = await createAndOpenArticle(page);

  await test.step('B が A の記事にコメントする', async () => {
    await asOtherUser(browser, baseURL, cleanupAlso, articlePath, async (otherPage) => {
      await postComment(otherPage, createTestComment());
    });
  });

  await test.step('通知一覧にコメントの通知がある', async () => {
    // 通知が遅れて作られても拾えるよう、「再読み込み → ベルを開く」ごと再試行する
    await expect(async () => {
      await page.reload();
      const notification = await openPanelAndFind(page, articlePath, 'さんがあなたの記事にコメントしました');
      await expect(notification).toBeVisible({ timeout: 5_000 });
    }).toPass({ timeout: 30_000 });
  });
});

// 台帳では本番も自動（@smoke）だが、本番の固定テストアカウントが無いため、当面はステージングで使い捨てユーザーを使う。
// 登録したばかりのユーザーなので通知は 0 件で、「通知はありません」が出る。通知があるときの一覧は NTF-001・002 で確かめている。
// 固定アカウントができたら、書き込みなしの @smoke 版を tests/smoke/ に足す（件数は決まらないので、見出しが出ることで確かめる）
test('[NTF-003] 通知一覧を開ける', async ({ loggedInPage: page }) => {
  await page.goto('/articles');
  await bell(page).click();

  await expect(page.getByRole('banner').getByRole('heading', { name: '通知', exact: true })).toBeVisible();
  await expect(page.getByRole('banner').getByText('通知はありません', { exact: true })).toBeVisible();
});
