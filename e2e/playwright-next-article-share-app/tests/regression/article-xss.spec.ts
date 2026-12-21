import { test, expect } from '../../fixtures';
import { createTestArticle, createArticle, openArticleFromList } from '../../helpers/article';

// 本番は対象外（記事の投稿が要るため、ステージングで担保する）。影響度リスト IMP-017（R1）。
// 本文に HTML のタグを入れて投稿し、どの画面でもスクリプトとして動かないことを確かめる。
// 「動いた」ことは、タグの中のスクリプトがコンソールに出す目印（実行ごとにユニーク）で見る。
// alert は使わない（ダイアログが出るとブラウザ操作が止まるため）。投稿から詳細の表示まで、ページ全体のコンソールを見張る。
// 台帳の期待結果は「文字としてそのまま表示されるか、取り除かれる」なので、どちらでも通す。
// 確かめているのは代表的なタグ（script・img の onerror・svg の onload）だけで、XSS がまったく無いことの証明ではない
test('[ART-012] 記事本文に書いた HTML のタグは、文字として表示され動作しない', async ({ loggedInPage: page }) => {
  const article = createTestArticle();
  const marker = `e2e-xss-${article.title.replace('e2e-記事-', '')}`;
  const payloads = [
    `<script>console.log('${marker}-script')</script>`,
    `<img src="x" onerror="console.log('${marker}-img')">`,
    `<svg onload="console.log('${marker}-svg')"></svg>`,
  ];
  article.body = `${article.body}\n\n${payloads.join('\n\n')}\n\n本文の終わり ${marker}`;

  const executed: string[] = [];
  page.on('console', (msg) => {
    if (msg.text().includes(marker)) executed.push(msg.text());
  });
  page.on('dialog', async (dialog) => {
    executed.push(`dialog: ${dialog.message()}`);
    await dialog.dismiss();
  });

  await createArticle(page, article);
  await openArticleFromList(page, article.title);

  // 本文が最後まで表示されてから判定する（読み込み前に「動いていない」と判定しないため）
  await expect(page.getByText(`本文の終わり ${marker}`)).toBeVisible();

  await test.step('タグがスクリプトとして動かない', async () => {
    // img の onerror は画像の読み込み失敗後に動く。タグが文字になっていれば読み込み自体が起きず待つ対象が無いため、
    // 通信の静まりは待たず（networkidle は非推奨で、Vercel では解析などの通信で不安定になりうる）、固定で少し待つ
    // eslint-disable-next-line playwright/no-wait-for-timeout -- 待つ対象が無いことを確かめるため（上の説明）
    await page.waitForTimeout(1000);
    expect(executed).toEqual([]);
  });

  await test.step('本文に、スクリプトを動かせる要素が入っていない', async () => {
    // タグが文字として出るか取り除かれていれば、目印入りの script 要素やイベント属性は DOM に無い
    // Next.js がページのデータを埋め込む script（self.__next_f.push(...)）には、本文がエスケープされた文字列として入る。
    // これはデータで実行されないため数えない
    // eslint-disable-next-line no-restricted-syntax -- script 要素を数えるだけ（DOM を書き換えない）。script は画面に出ないため
    const scripts = await page.evaluate(
      (m) =>
        [...document.querySelectorAll('script')].filter(
          (s) => s.textContent?.includes(m) && !s.textContent.trimStart().startsWith('self.__next_f'),
        ).length,
      marker,
    );
    expect(scripts).toBe(0);
    await expect(page.locator(`[onerror*="${marker}"], [onload*="${marker}"]`)).toHaveCount(0);
  });
});
