import { Browser, Page } from '@playwright/test';
import { test, expect } from '../../fixtures';
import { createTestUser, signup, TestUser } from '../../helpers/auth';
import { createTestArticle, createArticle, openArticleFromList } from '../../helpers/article';
import { createTestComment, postComment } from '../../helpers/comment';

// 通知（NTF-001〜004）。NTF-001・002 は本番は手動（2 ユーザーが必要で、本番への書き込みになるため）。ステージングで担保する。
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

/**
 * 他の利用者を別コンテキストで登録し、そのページを返す。使い終わったら context を閉じる。
 * 登録を送る前に後片付けの対象にする（途中で失敗しても残さない）
 */
async function signupOtherUser(browser: Browser, baseURL: string | undefined, cleanupAlso: (user: TestUser) => void) {
  const other = createTestUser();
  cleanupAlso(other);
  const context = await browser.newContext({ baseURL });
  const otherPage = await context.newPage();
  await signup(otherPage, other);
  return { context, otherPage };
}

/** B を別コンテキストで登録し、記事を開いて action を行う */
async function asOtherUser(
  browser: Browser,
  baseURL: string | undefined,
  cleanupAlso: (user: TestUser) => void,
  articlePath: string,
  action: (otherPage: Page) => Promise<void>,
) {
  const { context, otherPage } = await signupOtherUser(browser, baseURL, cleanupAlso);
  try {
    await otherPage.goto(articlePath);
    await action(otherPage);
  } finally {
    await context.close();
  }
}

/** 開いている記事にいいねする。いいねボタンは、いいね数がそのままボタンの名前になっている */
async function likeArticle(otherPage: Page) {
  const likeButton = otherPage.getByRole('article').getByRole('button', { name: /^\d+$/ });
  await expect(likeButton).toHaveAccessibleName('0');
  await likeButton.click();
  // 押した結果が保存されたことを、数が 1 になることで待つ（Server Actions のコールドスタートに備えて長め）
  await expect(likeButton).toHaveAccessibleName('1', { timeout: 30_000 });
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
    await asOtherUser(browser, baseURL, cleanupAlso, articlePath, likeArticle);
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

// 本番は対象外（3 人の利用者と書き込みが要るため）。影響度リスト IMP-027（R1）。
// B が A の記事にいいねし、A には通知が届いていることを先に確かめる（通知そのものが壊れていると「無い」が当たり前になるため）。
// そのうえで、B（いいねした本人。宛先ではなく操作した人で絞るバグ）と C（関係ない人。全員の通知を出すバグ）のベルに、その通知が無いことを確かめる。
// B・C は登録したばかりなので、自分宛ての通知も無く「通知はありません」が出る。
// 他の利用者の通知を既読にできないこと（サーバー側）は、外から叩ける API が無く確かめていない
test('[NTF-004] 他の利用者宛ての通知は見えない', async ({ loggedInPage: page, browser, baseURL, cleanupAlso }) => {
  const articlePath = await createAndOpenArticle(page);
  const b = await signupOtherUser(browser, baseURL, cleanupAlso);
  try {
    await test.step('B が A の記事にいいねする', async () => {
      await b.otherPage.goto(articlePath);
      await likeArticle(b.otherPage);
    });

    await test.step('A には通知が届いている', async () => {
      await expect(async () => {
        await page.reload();
        const notification = await openPanelAndFind(page, articlePath, 'さんがあなたの記事にいいねしました');
        await expect(notification).toBeVisible({ timeout: 5_000 });
      }).toPass({ timeout: 30_000 });
    });

    await test.step('B（いいねした本人）には見えない', async () => {
      await b.otherPage.reload();
      await expectNoNotificationFor(b.otherPage, articlePath);
    });
  } finally {
    await b.context.close();
  }

  await test.step('C（関係ない人）には見えない', async () => {
    const c = await signupOtherUser(browser, baseURL, cleanupAlso);
    try {
      await c.otherPage.goto('/articles');
      await expectNoNotificationFor(c.otherPage, articlePath);
    } finally {
      await c.context.close();
    }
  });
});

/** ベルを開き、この記事への通知が無く、「通知はありません」が出ることを確かめる（登録したばかりの利用者で使う） */
async function expectNoNotificationFor(page: Page, articlePath: string) {
  await bell(page).click();
  const banner = page.getByRole('banner');
  await expect(banner.getByRole('heading', { name: '通知', exact: true })).toBeVisible();
  // 「通知はありません」は一覧の読み込みが終わってから出るので、これが出てから「無い」を判定する
  await expect(banner.getByText('通知はありません', { exact: true })).toBeVisible();
  await expect(banner.locator(`a[href="${articlePath}"]`)).toHaveCount(0);
}
