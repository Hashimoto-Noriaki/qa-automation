import { test, expect } from '../../fixtures';
import { createTestArticle } from '../../helpers/article';
import { saveDraft, draftCard } from '../../helpers/draft';

// 下書き一覧の表示（DRF-002）。
// 台帳では本番も自動（@smoke）だが、/drafts は認証必須で本番の固定テストアカウントが無いため、当面はステージングのみ。
// 登録したばかりの testUser（loggedInPage）で 0 件の表示を確かめ、1 件保存してカードが出ることも確かめる。
// 固定アカウントができたら @smoke 版（書き込みなし）を tests/smoke/ に足す

test('[DRF-002] 下書き一覧が表示される', async ({ loggedInPage: page }) => {
  await test.step('0 件のときはその旨が表示される', async () => {
    await page.goto('/drafts');
    await expect(page.getByRole('heading', { name: '下書き一覧', exact: true })).toBeVisible();
    await expect(page.getByText('下書きはありません')).toBeVisible();
  });

  const draft = createTestArticle();
  await saveDraft(page, draft);

  await test.step('下書きがあるときはカードが表示される', async () => {
    await expect(page.getByRole('heading', { name: '下書き一覧', exact: true })).toBeVisible();
    await expect(page.getByText('下書きはありません')).toHaveCount(0);
    const card = draftCard(page, draft.title);
    await expect(card.getByRole('button', { name: /編集する/ })).toBeVisible();
    await expect(card.getByRole('button', { name: /下書きを削除する/ })).toBeVisible();
  });
});
