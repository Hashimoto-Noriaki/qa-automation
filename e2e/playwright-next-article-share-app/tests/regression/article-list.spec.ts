import { test, expect } from '../../fixtures';

// 台帳では本番も自動（@smoke）だが、本番の固定テストアカウントがまだ無いため、当面はステージングだけで流す。
// loggedInPage で登録した使い捨てユーザーで確認する（後片付けで退会）。記事は作らない（読み取りのみ）。
// 固定アカウントが用意できたら、それを使う @smoke 版を tests/smoke/ に足す
test('[ART-001] ログイン後に記事一覧が表示される', async ({ loggedInPage: page }) => {
  await page.goto('/articles');

  await expect(page).toHaveURL(/\/articles$/);
  // 公開記事の有無は環境・タイミングで変わる（ステージングは 0 件のことがある）ため、
  // 記事カード（<article>）が 1 件以上あるか、0 件のときの表示が出ていれば一覧が表示できているとみなす。
  // 作った記事が一覧に出ることは ART-003 で確認する
  const firstCard = page.getByRole('article').first();
  const emptyMessage = page.getByText('まだ記事がありません');
  await expect(firstCard.or(emptyMessage)).toBeVisible();
  // 一覧画面の操作（新規投稿への導線）が出ている
  await expect(page.getByRole('link', { name: '新規投稿' })).toBeVisible();
});
