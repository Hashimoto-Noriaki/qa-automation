import { defineConfig, devices } from '@playwright/test';
import { baseURL, envName, runId } from './_kit/env';

// 1 回の実行の ID。ワーカーが作り直されても同じ値になるよう環境変数で共有する（env.ts）
runId();
const env = envName();

export default defineConfig({
  // 書き込みのある TC を勝手に流し直さない（uat/docs/guideline.md 3 章 6）。流し直しは人が決める
  retries: 0,
  // 証跡を 1 つずつ撮る。同じアカウントの操作が混ざらないようにする
  workers: 1,
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  timeout: 10 * 60_000,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: env === 'prod' && !process.env.UAT_PROD_URL ? 'http://prod-url-not-set.invalid' : baseURL(env),
    navigationTimeout: 30_000,
    // 録画は actor.ts が自分で撮る（タブごと・TC のフォルダに振り分ける）
    video: 'off',
    trace: 'off',
    ...devices['Desktop Chrome'],
  },
  projects: [
    // キットの自己テスト。アプリには繋がない（偽のサイトで確かめる）
    { name: 'selftest', testDir: './selftest' },
    // ログイン状態を作る（UAT_EMAIL / UAT_PASSWORD）
    { name: 'login', testDir: './_kit', testMatch: /login\.setup\.ts/ },
    // 依頼票ごとの spec。自己テストが通らなければ流さない
    { name: 'uat', testDir: './tickets', dependencies: ['selftest'] },
  ],
});
