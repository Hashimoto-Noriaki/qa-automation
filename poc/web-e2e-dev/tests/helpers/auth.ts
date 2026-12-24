// 認証まわりの操作。Playwright 版（e2e/playwright-next-article-share-app/helpers/auth.ts）と同じ手順を e2e の書き方で書いたもの
import type { App, Screen } from 'e2e';
import type { Browser } from '@e2e-dev/web';

export interface TestUser {
  name: string;
  email: string;
  password: string;
}

const LOGIN_ERROR = 'メールアドレスまたはパスワードが間違っています';

/** 実行ごとにユニークな値。デプロイ環境で残ったデータを識別できるよう e2e- で始める */
export function uniqueId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

/**
 * テスト用のパスワードを実行ごとに作る（パスワードらしい文字列をコードに書くと GitGuardian に誤検知されるため）。
 * 大文字・小文字・数字・記号を必ず 1 文字ずつ含める
 */
export function createPassword(length: number): string {
  const chars = 'abcdefghijkmnpqrstuvwxyz23456789';
  const rest = Array.from({ length: length - 4 }, () => chars[Math.floor(Math.random() * chars.length)]);
  return 'Aa1!' + rest.join('');
}

export function createTestUser(): TestUser {
  return { name: 'e2e-user', email: `e2e-${uniqueId()}@example.com`, password: createPassword(12) };
}

export async function signup(app: App, screen: Screen, browser: Browser, user: TestUser) {
  await app.open('/signup');
  await screen.getByPlaceholder('例)山田太郎(ニックネーム可)').fill(user.name);
  await screen.getByPlaceholder('メールアドレス').fill(user.email);
  await screen.getByPlaceholder('パスワード').fill(user.password);
  await screen.getByRole('button', '新規登録').tap();
  // waitForURL は関数を受け付けないので正規表現で待つ（登録後は /articles に遷移する）
  await browser.waitForURL(/\/articles$/, { timeout: 30_000 });
}

export async function submitLogin(app: App, screen: Screen, user: TestUser) {
  await app.open('/login');
  await screen.getByPlaceholder('メールアドレス').fill(user.email);
  await screen.getByPlaceholder('パスワード').fill(user.password);
  await screen.getByRole('button', 'ログイン').tap();
}

/**
 * ログインを試み、成功したかを返す（後片付け用）。
 * 退会済み・未登録ならエラー表示になるので false。どちらにもならなければ例外を投げる。
 * Playwright 版は 2 つの待ちを Promise.race で競わせているが、e2e では負けた方の待ちが残ると
 * STEP_NOT_AWAITED で落ちるため、locator.or() で 1 つの待ちにしている
 */
export async function tryLogin(app: App, screen: Screen, user: TestUser, timeout = 30_000): Promise<boolean> {
  await submitLogin(app, screen, user);
  const loggedIn = screen.getByRole('button', 'ログアウト');
  const rejected = screen.getByText(LOGIN_ERROR);
  try {
    await loggedIn.or(rejected).waitFor({ timeout });
  } catch {
    throw new Error(`ログインの結果を判定できませんでした（${timeout}ms 待機）`);
  }
  return !(await rejected.isVisible());
}

/** ログアウトボタンは記事一覧のヘッダーにしかないので、先に /articles を開く */
export async function logout(app: App, screen: Screen, browser: Browser) {
  await app.open('/articles');
  await screen.getByRole('button', 'ログアウト').tap();
  await browser.waitForURL(/\/login(\?|$)/);
}

/** 退会する。退会すると投稿した記事も削除される（アプリ側でカスケード削除） */
export async function withdraw(app: App, screen: Screen, browser: Browser) {
  await app.open('/settings/withdraw');
  const off = await browser.onDialog('accept');
  await screen.getByRole('button', '退会する').tap();
  await browser.waitForURL(/^(?!.*\/settings).*$/, { timeout: 30_000 });
  await off();
}
