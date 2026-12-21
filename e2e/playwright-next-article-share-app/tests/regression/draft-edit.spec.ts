import { test, expect } from '../../fixtures';
import { createTestArticle } from '../../helpers/article';
import { saveDraft, openDraftFromList } from '../../helpers/draft';

// 下書きの編集（DRF-003）。台帳では本番は手動（本番への書き込みのため）なので、ステージングで自動化する。
// 下書きは testUser の退会で消える

test('[DRF-003] 下書きを編集して保存できる', async ({ loggedInPage: page }) => {
  const draft = createTestArticle();
  await saveDraft(page, draft);
  const editedTitle = `${draft.title}-edited`;
  const editedBody = `${draft.body}\n\n編集で追記した行`;

  await test.step('下書きを開いて編集し、下書き保存する', async () => {
    await openDraftFromList(page, draft.title);
    await page.getByPlaceholder('タイトルを入力してください').fill(editedTitle);
    await page.getByPlaceholder('エンジニアに関わる知識をMarkdown記法で書いて共有しよう').fill(editedBody);
    await page.getByRole('button', { name: '下書き保存' }).click();
    await page.waitForURL(/\/drafts$/);
  });

  await test.step('下書き一覧が変更後のタイトルになる', async () => {
    await expect(page.getByRole('heading', { name: editedTitle, exact: true })).toBeVisible();
    await expect(page.getByRole('heading', { name: draft.title, exact: true })).toHaveCount(0);
  });

  // 一覧の表示だけでなく、保存された中身が変わったこと（IMP-021: 古い内容に戻る）を開いて確かめる
  await test.step('開くと変更後の内容が入っている', async () => {
    await openDraftFromList(page, editedTitle);
    await expect(page.getByPlaceholder('タイトルを入力してください')).toHaveValue(editedTitle);
    await expect(page.getByPlaceholder('エンジニアに関わる知識をMarkdown記法で書いて共有しよう')).toHaveValue(
      editedBody,
    );
  });
});
