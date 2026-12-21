import { test, expect } from '../../fixtures';
import { createTestArticle, createArticle } from '../../helpers/article';

// 本番は対象外（入力チェックが壊れていた場合に本番へ記事が公開されてしまうため）。
// チェックが壊れて投稿されてしまっても、testUser の退会で記事ごと削除される
test('[ART-004] タイトル未入力で投稿するとエラーが表示される', async ({ loggedInPage: page }) => {
  const article = createTestArticle();

  // タイトル以外（タグ・本文）は入れて、タイトルだけが原因でエラーになるようにする
  await page.goto('/articles/new');
  await page.getByPlaceholder('タグを入力してください。スペース区切りで5つまで入力できます。').fill(article.tags);
  await page.getByPlaceholder('エンジニアに関わる知識をMarkdown記法で書いて共有しよう').fill(article.body);
  await page.locator('button').filter({ hasText: '公開設定へ' }).click();

  await test.step('エラーが表示される', async () => {
    // 入力欄のプレースホルダーも同じ文言なので、テキストとして表示されたエラーだけを数える（getByText はプレースホルダーに当たらない）
    await expect(page.getByText('タイトルを入力してください', { exact: true })).toBeVisible();
    await expect(page).toHaveURL(/\/articles\/new$/);
  });

  await test.step('投稿されない', async () => {
    // 投稿されていればタイトルが空の記事カードができる。ほかのテストが並行して作る記事は必ずタイトルがあるので、空のものだけを数える
    // 一覧が未描画（0 件）で通ってしまわないよう、先に記事を 1 件作って、そのカードが表示されるのを待ってから数える
    const control = createTestArticle();
    await createArticle(page, control);
    await page.goto('/articles');
    await expect(page.getByText(control.title).first()).toBeVisible();
    // eslint-disable-next-line no-restricted-syntax -- 見出しが空のカードを数えるだけ（DOM を書き換えない）。名前が空の見出しはロールで絞れない
    const emptyTitleCards = await page
      .getByRole('article')
      .evaluateAll((cards) => cards.filter((card) => card.querySelector('h2')?.textContent?.trim() === '').length);
    expect(emptyTitleCards).toBe(0);
  });
});
