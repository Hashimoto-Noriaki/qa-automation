import { test, expect } from '../../fixtures';
import { createTestUser, signup } from '../../helpers/auth';
import { createTestArticle } from '../../helpers/article';
import { saveDraft } from '../../helpers/draft';

// 他人の下書きが見えないこと（DRF-006）。台帳では本番は対象外（2 ユーザーと下書きが必要）なので、ステージングで担保する。
// ユーザー A（下書きの持ち主）は別コンテキストで登録し、cleanupAlso で後片付けの対象にする（退会で下書きも消える）。
// ユーザー B は testUser（loggedInPage）。
// 下書きが出うる場所を 1 か所ずつ確かめる。どこで見えたかを全部出すため expect.soft にしている。
// 自動化した時点では /drafts/{id}/edit と /articles/{id} で見えていた（修正済み）
// Issue: https://github.com/Hashimoto-Noriaki/next-article-share-app/issues/528
// /articles/{id}/edit も、コード上は下書きの内容が出る作りだった（app#535 で修正。2026-12-13 に追加）
// Issue: https://github.com/Hashimoto-Noriaki/next-article-share-app/issues/527

test('[DRF-006] 下書きは他のユーザーから見えない', async ({ loggedInPage: page, browser, baseURL, cleanupAlso }) => {
  const draft = createTestArticle();

  const draftId = await test.step('ユーザー A で下書きを保存する', async () => {
    const owner = createTestUser();
    cleanupAlso(owner);
    const context = await browser.newContext({ baseURL });
    try {
      const ownerPage = await context.newPage();
      await signup(ownerPage, owner);
      return await saveDraft(ownerPage, draft);
    } finally {
      await context.close();
    }
  });

  const title = page.getByText(draft.title);

  await test.step('記事一覧に出ない', async () => {
    await page.goto('/articles');
    // 一覧が描画されたことを先に確かめる（読み込み前に「出ない」と判定しないため）
    await expect(page.locator('article').first().or(page.getByText('まだ記事がありません'))).toBeVisible();
    await expect.soft(title, '記事一覧').toHaveCount(0);
  });

  await test.step('B の下書き一覧に出ない', async () => {
    await page.goto('/drafts');
    // eslint-disable-next-line playwright/no-networkidle -- 「出ない」ことを確かめるため、描画の終わりを待つ目印が画面に無い。置き換えは #109 の後で検討
    await page.waitForLoadState('networkidle');
    await expect.soft(title, '/drafts').toHaveCount(0);
  });

  for (const path of [
    `/drafts?id=${draftId}`,
    `/drafts/${draftId}/edit`,
    `/articles/${draftId}`,
    `/articles/${draftId}/edit`,
  ]) {
    await test.step(`${path} を開いても内容が出ない`, async () => {
      await page.goto(path);
      // 画面の描画（クライアント側のフォームを含む）を待ってから判定する
      // eslint-disable-next-line playwright/no-networkidle -- 上と同じ
      await page.waitForLoadState('networkidle');
      await expect.soft(title, path).toHaveCount(0);
      // 編集フォームは入力欄の value に入るので getByText では拾えない。入力欄があるときだけ中身を確かめる
      const titleInput = page.getByPlaceholder('タイトルを入力してください');
      // eslint-disable-next-line playwright/no-conditional-in-test -- 開く URL によって編集フォームがあったりなかったりする（上の説明）
      if (await titleInput.count()) {
        // eslint-disable-next-line playwright/no-conditional-expect -- 上と同じ
        await expect.soft(titleInput, `${path} のタイトル入力欄`).not.toHaveValue(draft.title);
      }
    });
  }
});
