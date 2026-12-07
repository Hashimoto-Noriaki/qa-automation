import { Locator, Page } from '@playwright/test';

/**
 * 開いている記事詳細のいいねボタン。いいね数がそのままボタンの名前になっている（例: 「0」）。
 * いいね済みかどうかは色（クラス）とアイコンの形でしか出ておらず、aria-pressed や data-testid は無い。
 * そのため状態は数と、再読み込みしても数が保たれることで確かめる
 *
 * 前提（壊れたときはまずここを疑う）:
 * - ボタンの名前は数字だけ（`/^\d+$/`）。アイコンに aria-label が付くなどして名前が変わると、
 *   このロケーターも、名前で数を見ている `toHaveAccessibleName('0')` なども一緒に壊れる
 * - 記事（`article`）の中に、名前が数字だけのボタンが他に無い。増えると strict mode 違反になる
 * - アプリ側に `data-testid` が付いたら、それを使うロケーターに置き換える
 */
export function likeButton(page: Page): Locator {
  return page.getByRole('article').getByRole('button', { name: /^\d+$/ });
}
