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
