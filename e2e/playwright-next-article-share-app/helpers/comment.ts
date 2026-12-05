import { Locator, Page } from '@playwright/test';
import { uniqueId } from './auth';

/** 実行ごとにユニークなコメント本文。ステージングで残ったデータを識別できるよう e2e- で始める */
export function createTestComment(): string {
  return `e2e-コメント-${uniqueId()}`;
}

/** 記事詳細のコメント欄（見出し「コメント (件数)」の section） */
export function commentSection(page: Page): Locator {
  return page.locator('section').filter({ has: page.getByRole('heading', { name: /^コメント/ }) });
}

/**
 * 本文で 1 件のコメントを探す。投稿者名は使い捨てユーザーで同じ（e2e-user）なので本文で見分ける。
 * コメント欄は「投稿フォーム」と「一覧（div）> コメント（div）」の並びなので、一覧の直下の div を 1 件とみなす
 */
export function commentItem(page: Page, body: string): Locator {
  return commentSection(page)
    .locator(':scope > div > div')
    .filter({ has: page.getByText(body, { exact: true }) });
}

/**
 * 開いている記事詳細でコメントを投稿し、一覧に出るまで待つ。
 * 投稿は Server Actions なので、コールドスタートに備えて一覧に出るまでの待ちだけ長めにする
 */
export async function postComment(page: Page, body: string, timeout = 30_000) {
  await commentSection(page).getByPlaceholder('コメントを入力...').fill(body);
  await commentSection(page).getByRole('button', { name: 'コメントする', exact: true }).click();
  await commentItem(page, body).waitFor({ timeout });
}
