import { Locator, Page } from '@playwright/test';

/**
 * 開いている記事詳細のいいねボタン。いいね数がそのままボタンの名前になっている（例: 「0」）。
 * いいね済みかどうかは色（クラス）とアイコンの形でしか出ておらず、aria-pressed や data-testid は無い。
 * そのため状態は数と、再読み込みしても数が保たれることで確かめる
 */
export function likeButton(page: Page): Locator {
  return page.getByRole('article').getByRole('button', { name: /^\d+$/ });
}
