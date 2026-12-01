import { test, expect } from '../../fixtures';
import { createTestArticle, openArticleFromList } from '../../helpers/article';
import { saveDraft, openDraftFromList } from '../../helpers/draft';

// 下書きの公開（DRF-004）。台帳では本番は手動（公開記事が一般ユーザーに見えるため）なので、ステージングで自動化する。
// 公開した記事は testUser の退会で消える

test('[DRF-004] 下書きを公開できる', async ({ loggedInPage: page }) => {
  const draft = createTestArticle();
  await saveDraft(page, draft);

  await test.step('下書きを開いて公開する', async () => {
    await openDraftFromList(page, draft.title);
    await page.getByRole('button', { name: '公開する' }).click();
    await page.waitForURL(/\/articles$/);
  });

  await test.step('記事一覧に出て、詳細で内容が読める', async () => {
    await expect(page.getByText(draft.title).first()).toBeVisible();
    await openArticleFromList(page, draft.title);
    await expect(page.getByRole('heading', { name: draft.title, exact: true })).toBeVisible();
    // 本文の最終行（ID 入りで記事ごとに違う）が出ることで、下書きの本文がそのまま公開されたことを確かめる
    await expect(page.getByText(draft.body.split('\n').pop()!)).toBeVisible();
  });

  await test.step('下書き一覧から消える', async () => {
    await page.goto('/drafts');
    // testUser の下書きはこの 1 件だけなので、0 件の表示が出ることで確かめる（一覧が描画されずに通るのを防ぐ）
    await expect(page.getByText('下書きはありません')).toBeVisible();
    await expect(page.getByRole('heading', { name: draft.title, exact: true })).toHaveCount(0);
  });
});
