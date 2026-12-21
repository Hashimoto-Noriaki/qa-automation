import { Browser, Page } from '@playwright/test';

/**
 * ログインと、使い捨てユーザーの登録・退会。
 * e2e/playwright-next-article-share-app/helpers/auth.ts と同じ画面操作（独立したプロジェクトなので import せず写している）。
 */

export interface Account {
  email: string;
  password: string;
}

/** e2e/ と同じく 12 文字（大文字・小文字・数字・記号を含む）。コードに直接書くと秘密情報のスキャンに誤検知されるので実行ごとに作る */
function password(): string {
  const chars = 'abcdefghijkmnpqrstuvwxyz23456789';
  return 'Aa1!' + Array.from({ length: 8 }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
}

export function createAccount(): Account {
  return {
    email: `e2e-explore-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.com`,
    password: password(),
  };
}

export async function login(page: Page, account: Account) {
  await page.goto('/login');
  await page.getByPlaceholder('メールアドレス').fill(account.email);
  await page.getByPlaceholder('パスワード').fill(account.password);
  await page.locator('button[type="submit"]').filter({ hasText: 'ログイン' }).click();
  await page.waitForURL((url) => url.pathname !== '/login', { timeout: 30_000 });
}

/** 安全装置の無いコンテキストで登録する（書き込み許可ホストでのみ呼ぶ） */
export async function signup(browser: Browser, baseURL: string, account: Account) {
  const context = await browser.newContext({ baseURL });
  try {
    const page = await context.newPage();
    await page.goto('/signup');
    await page.getByPlaceholder('例)山田太郎(ニックネーム可)').fill('e2e-user'); // 名前は 10 文字以内
    await page.getByPlaceholder('メールアドレス').fill(account.email);
    await page.getByPlaceholder('パスワード').fill(account.password);
    await page.locator('button[type="submit"]').filter({ hasText: '新規登録' }).click();
    await page.waitForURL((url) => url.pathname !== '/signup', { timeout: 30_000 });
  } finally {
    await context.close();
  }
}

/**
 * 安全装置の無いコンテキストでログインして退会する。退会で投稿も消える。
 * 登録が途中で失敗した場合にも呼ぶので、ログインが拒否された（＝登録されていない）ときは何もせず false を返す。
 * どちらとも判定できないときは例外を投げる（データが残っている可能性がある）
 */
export async function withdraw(browser: Browser, baseURL: string, account: Account): Promise<boolean> {
  const context = await browser.newContext({ baseURL });
  try {
    const page = await context.newPage();
    await page.goto('/login');
    await page.getByPlaceholder('メールアドレス').fill(account.email);
    await page.getByPlaceholder('パスワード').fill(account.password);
    await page.locator('button[type="submit"]').filter({ hasText: 'ログイン' }).click();
    const result = await Promise.race([
      page.waitForURL((url) => url.pathname !== '/login', { timeout: 30_000 }).then(() => 'loggedIn' as const),
      page
        .getByText('メールアドレスまたはパスワードが間違っています')
        .waitFor({ timeout: 30_000 })
        .then(() => 'rejected' as const),
    ]).catch(() => 'unknown' as const);
    if (result === 'rejected') return false;
    if (result === 'unknown') throw new Error(`退会のためのログインの結果を判定できませんでした（${account.email}）`);
    await page.goto('/settings/withdraw');
    page.once('dialog', (d) => d.accept());
    await page.getByRole('button', { name: '退会する' }).click();
    await page.waitForURL((url) => !url.pathname.startsWith('/settings'), { timeout: 30_000 });
    return true;
  } finally {
    await context.close();
  }
}
