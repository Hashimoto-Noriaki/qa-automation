import { test, expect } from '@playwright/test';

// 静的ページ（ログイン不要）。読み取りだけなので @smoke（本番でも流す）。
// トップページ（STC-001）は top.spec.ts。ログインが要るチュートリアル（STC-003）は tests/regression/ にある

// 見出しは「<アプリ名> について」。アプリ名が変わっても落ちないよう「について」で終わることだけを見る
test('[STC-002] ガイドページが表示される', { tag: '@smoke' }, async ({ page }) => {
  const response = await page.goto('/guide');
  expect(response?.status()).toBe(200);
  // ログインにリダイレクトされず、ガイドのページに留まる
  await expect(page).toHaveURL(/\/guide$/);
  await expect(page.getByRole('heading', { level: 1, name: /について$/ })).toBeVisible();
});

// /api-docs は OpenAPI のドキュメント（Swagger UI 形式で、画面はブラウザ側で組み立てる）。
// h1 にタイトル（「<アプリ名> API <版>」）が出ることと、主な分類（記事・認証）の見出しが出ることで、仕様が読み込めたことを確かめる。
// 個々の API の中身は見ない
test('[STC-004] API ドキュメントが表示される', { tag: '@smoke' }, async ({ page }) => {
  const response = await page.goto('/api-docs');
  expect(response?.status()).toBe(200);
  await expect(page).toHaveURL(/\/api-docs$/);
  await expect(page.getByRole('heading', { level: 1, name: / API / })).toBeVisible();
  await expect(page.getByRole('heading', { level: 3, name: /^Articles/ })).toBeVisible();
  await expect(page.getByRole('heading', { level: 3, name: /^Auth/ })).toBeVisible();
});
