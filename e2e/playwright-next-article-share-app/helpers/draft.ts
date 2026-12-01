import { Page } from '@playwright/test';
import { TestArticle } from './article';

/**
 * /articles/new から下書き保存し、下書きの ID を返す。保存後は /drafts にリダイレクトされる。
 * ID は下書き一覧のリンク（/drafts?id=<ID>）から読む
 */
export async function saveDraft(page: Page, draft: TestArticle): Promise<string> {
  await page.goto('/articles/new');
  await page.getByPlaceholder('タイトルを入力してください').fill(draft.title);
  await page
    .getByPlaceholder('タグを入力してください。スペース区切りで5つまで入力できます。')
    .fill(draft.tags);
  await page
    .getByPlaceholder('エンジニアに関わる知識をMarkdown記法で書いて共有しよう')
    .fill(draft.body);
  await page.locator('button').filter({ hasText: '下書き保存' }).click();
  await page.waitForURL(/\/drafts$/);

  const href = await page
    .locator('a[href^="/drafts?id="]')
    .filter({ has: page.getByRole('heading', { name: draft.title, exact: true }) })
    .getAttribute('href');
  const id = href ? new URL(href, page.url()).searchParams.get('id') : null;
  if (!id) throw new Error(`下書き一覧から「${draft.title}」の ID を読めませんでした`);
  return id;
}

/**
 * 下書き一覧で、タイトルの下書きのカード。
 * タイトル（h3）を含む div のうち、文書順で最後のもの（いちばん内側）がカードになる
 */
export function draftCard(page: Page, title: string) {
  return page
    .locator('div')
    .filter({ has: page.getByRole('heading', { name: title, exact: true }) })
    .last();
}

/** 下書き一覧から、タイトルの下書きの「編集する」で編集画面へ移動する */
export async function openDraftFromList(page: Page, title: string) {
  await page.goto('/drafts');
  await draftCard(page, title).getByRole('button', { name: /編集する/ }).click();
  await page.waitForURL(/\/drafts\/[^/]+\/edit$/);
}
