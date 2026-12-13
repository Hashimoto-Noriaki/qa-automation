import type { Page } from '@playwright/test';

/**
 * ログインの画面操作。e2e/playwright-next-article-share-app/helpers/auth.ts と同じ
 * （独立したプロジェクトなので import せず写している。画面が変わったら両方を直す）。
 */
export async function login(page: Page, email: string, password: string) {
  await page.goto('/login');
  await page.getByPlaceholder('メールアドレス').fill(email);
  await page.getByPlaceholder('パスワード').fill(password);
  await page.locator('button[type="submit"]').filter({ hasText: 'ログイン' }).click();
  await page.waitForURL((url) => url.pathname !== '/login', { timeout: 30_000 });
}
