import { Locator, Page } from '@playwright/test';

/**
 * 開いている記事詳細のストックボタン。ストックしていないときは「ストック」、ストック済みのときは「ストック済み」が名前になる
 */
export function stockButton(page: Page): Locator {
  return page.getByRole('article').getByRole('button', { name: /^ストック(済み)?$/ });
}

/** ストック一覧（/stocks）の見出し */
export function stocksHeading(page: Page): Locator {
  return page.getByRole('heading', { name: 'ストックした記事', level: 1 });
}

/** ストック一覧（/stocks）で、記事のパスへのリンクになっているカードを探す。タイトルは呼び出し側で確かめる */
export function stockedCard(page: Page, articlePath: string): Locator {
  return page.getByRole('main').locator(`a[href$="${articlePath}"]`);
}
