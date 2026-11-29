import { defineConfig, devices } from '@playwright/test';
import environments from './environments.json';

// 1 回の実行の ID。ロールをまたいで結果を突き合わせる（権限の表）ために使う。
// ワーカーはテストが失敗すると作り直されるので、モジュール内の変数ではなく環境変数で共有する
process.env.EXPLORE_RUN_ID ??= new Date().toISOString().replace(/[:.]/g, '-');

export default defineConfig({
  testDir: './tests',
  // 429 の待ち合わせと結果の比較を単純にするため、同時に 1 つだけ流す
  workers: 1,
  fullyParallel: false,
  retries: 0,
  forbidOnly: !!process.env.CI,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: process.env.BASE_URL ?? environments.local,
    navigationTimeout: 30_000,
    // 録画・トレースは負荷で件数が変わるので普段はオフ（exploratory/docs/guideline.md 6 章）
    trace: 'off',
    video: 'off',
    ...devices['Desktop Chrome'],
  },
  projects: [
    { name: 'guard-selftest', testMatch: /guard-selftest\.spec\.ts/ },
    // 安全装置の自己テストが通らなければ実環境を巡回しない
    { name: 'crawl', testMatch: /crawl\.spec\.ts/, dependencies: ['guard-selftest'] },
  ],
});
