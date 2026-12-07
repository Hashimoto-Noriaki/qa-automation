import { test, expect } from '../../fixtures';
import { createTestArticle, createArticle, openArticleFromList } from '../../helpers/article';
import { commentItem, commentSection, createTestComment, postComment } from '../../helpers/comment';

// 本番は手動（記事の投稿者に通知が届くため）。
// 自分の記事にコメントする（記事は testUser の後片付けの退会で一緒に消える）。
// 投稿直後の一覧に出るだけでなく、再読み込みしても残ることで保存されたことを確かめる
test('[CMT-001] 記事にコメントを投稿できる', async ({ loggedInPage: page }) => {
  const article = createTestArticle();
  await createArticle(page, article);
  await openArticleFromList(page, article.title);
  const body = createTestComment();

  await test.step('コメントを投稿すると一覧に出る', async () => {
    await expect(commentSection(page).getByRole('heading', { name: /^コメント/ })).toHaveText('コメント (0)');
    await postComment(page, body);
    await expect(commentItem(page, body)).toBeVisible();
    await expect(commentSection(page).getByRole('heading', { name: /^コメント/ })).toHaveText('コメント (1)');
  });

  await test.step('再読み込みしても残っている', async () => {
    await page.reload();
    await expect(commentItem(page, body)).toBeVisible();
  });
});

// 本番は手動（本番への書き込みのため）。
// 編集中はコメントの本文が入力欄（「コメント」）に変わるので、入力欄はコメント欄から探す。
// 変更後の本文が出て元の本文が消えること、再読み込みしても変更後のままであることを確かめる
test('[CMT-002] 自分のコメントを編集できる', async ({ loggedInPage: page }) => {
  const article = createTestArticle();
  await createArticle(page, article);
  await openArticleFromList(page, article.title);
  const before = createTestComment();
  const after = createTestComment();
  await postComment(page, before);

  await test.step('コメントを編集して保存する', async () => {
    await commentItem(page, before).getByRole('button', { name: '編集', exact: true }).click();
    const input = commentSection(page).getByRole('textbox', { name: 'コメント', exact: true });
    await expect(input).toHaveValue(before);
    await input.fill(after);
    await commentSection(page).getByRole('button', { name: '更新', exact: true }).click();
    // 保存は Server Actions なので、コールドスタートに備えて長めに待つ
    await expect(commentItem(page, after)).toBeVisible({ timeout: 30_000 });
    await expect(commentItem(page, before)).toHaveCount(0);
  });

  await test.step('再読み込みしても変更後のまま', async () => {
    await page.reload();
    await expect(commentItem(page, after)).toBeVisible();
    await expect(commentItem(page, before)).toHaveCount(0);
  });
});

// 本番は手動（本番への書き込みのため）。
// 確認ダイアログはブラウザの confirm（「コメントを削除しますか？」）。
// 先にキャンセルして消えないことを確かめ（確認なしで消える・キャンセルしても消えるバグ）、そのあと OK で消えることを確かめる
test('[CMT-003] 自分のコメントを削除できる（確認ダイアログあり）', async ({ loggedInPage: page }) => {
  const article = createTestArticle();
  await createArticle(page, article);
  await openArticleFromList(page, article.title);
  const body = createTestComment();
  await postComment(page, body);
  const heading = commentSection(page).getByRole('heading', { name: /^コメント/ });
  const deleteButton = commentItem(page, body).getByRole('button', { name: '削除', exact: true });

  await test.step('確認ダイアログでキャンセルすると消えない', async () => {
    // confirm が開いている間は click() が戻らないので、ハンドラを先に登録して閉じる
    let shown: { type: string; message: string } | undefined;
    page.once('dialog', async (d) => {
      shown = { type: d.type(), message: d.message() };
      await d.dismiss();
    });
    await deleteButton.click();
    expect(shown).toEqual({ type: 'confirm', message: 'コメントを削除しますか？' });
    await page.reload();
    await expect(commentItem(page, body)).toBeVisible();
    await expect(heading).toHaveText('コメント (1)');
  });

  await test.step('確認ダイアログで OK すると消える', async () => {
    page.once('dialog', (d) => d.accept());
    await deleteButton.click();
    // 削除は Server Actions なので、コールドスタートに備えて長めに待つ
    await expect(commentItem(page, body)).toHaveCount(0, { timeout: 30_000 });
    await expect(heading).toHaveText('コメント (0)');
  });

  await test.step('再読み込みしても消えたまま', async () => {
    await page.reload();
    await expect(heading).toHaveText('コメント (0)');
    await expect(commentItem(page, body)).toHaveCount(0);
  });
});

