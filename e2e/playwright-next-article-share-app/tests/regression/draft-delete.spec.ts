import { test, expect } from '../../fixtures';
import { createTestArticle } from '../../helpers/article';
import { saveDraft, draftCard } from '../../helpers/draft';

// 下書きの削除（DRF-005）。台帳では本番は手動（本番への書き込みのため）なので、ステージングで自動化する。
// 削除に失敗しても、下書きは testUser の退会で消える

test('[DRF-005] 下書きを削除できる', async ({ loggedInPage: page }) => {
  const draft = createTestArticle();
  await saveDraft(page, draft);

  await test.step('下書き一覧から削除する', async () => {
    // 確認ダイアログを承認し、文言は後で確かめる（ハンドラの中で expect すると失敗が分かりにくいため）
    let dialogMessage = '';
    page.once('dialog', async (dialog) => {
      dialogMessage = dialog.message();
      await dialog.accept();
    });
    await draftCard(page, draft.title)
      .getByRole('button', { name: /下書きを削除する/ })
      .click();
    await expect.poll(() => dialogMessage).toBe('この下書きを削除しますか？');
  });

  await test.step('下書き一覧から消える', async () => {
    // testUser の下書きはこの 1 件だけなので、0 件の表示が出ることで確かめる
    await expect(page.getByText('下書きはありません')).toBeVisible();
    await expect(page.getByRole('heading', { name: draft.title, exact: true })).toHaveCount(0);
    // 画面上だけでなく保存先からも消えたことを、読み込み直して確かめる
    await page.reload();
    await expect(page.getByText('下書きはありません')).toBeVisible();
  });
});
