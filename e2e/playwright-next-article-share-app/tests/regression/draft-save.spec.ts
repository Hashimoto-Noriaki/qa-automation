import { test, expect } from '../../fixtures';
import { createTestArticle } from '../../helpers/article';
import { saveDraft, openDraftFromList } from '../../helpers/draft';

// 下書きの保存（DRF-001）。台帳では本番は手動（本番への書き込みのため）なので、ステージングで自動化する。
// 下書きは testUser の退会で消える

test('[DRF-001] 下書きを保存できる', async ({ loggedInPage: page }) => {
  const draft = createTestArticle();
  // 保存後は /drafts に遷移する（saveDraft の中で待つ）
  await saveDraft(page, draft);

  await test.step('下書き一覧に表示される', async () => {
    await expect(page.getByRole('heading', { name: draft.title, exact: true })).toBeVisible();
  });

  // 台帳の期待結果は「一覧に表示される」まで。保存した内容が消えていないか（IMP-021）も合わせて確かめる
  await test.step('開くと保存した内容が入っている', async () => {
    await openDraftFromList(page, draft.title);
    await expect(page.getByPlaceholder('タイトルを入力してください')).toHaveValue(draft.title);
    await expect(page.getByPlaceholder('タグを入力してください。スペース区切りで5つまで入力できます。')).toHaveValue(
      draft.tags,
    );
    await expect(page.getByPlaceholder('エンジニアに関わる知識をMarkdown記法で書いて共有しよう')).toHaveValue(
      draft.body,
    );
  });
});
