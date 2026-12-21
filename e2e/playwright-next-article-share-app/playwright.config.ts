import { defineConfig, devices } from '@playwright/test';
import environments from './environments.json';

/**
 * See https://playwright.dev/docs/test-configuration.
 */
export default defineConfig({
  testDir: './tests',
  /* サーバーレス環境（Vercel / Cloud Run）のコールドスタートを考慮して長めにする */
  timeout: 60_000,
  expect: { timeout: 10_000 },
  /* Run tests in files in parallel */
  fullyParallel: true,
  /* Fail the build on CI if you accidentally left test.only in the source code. */
  forbidOnly: !!process.env.CI,
  /*
   * リトライは CI だけ。回数は直前の失敗のエラーで決まる（Playwright 1.66 から。#105）
   * - 通常は 1 回: 2 回続けて落ちたら NG というガイドライン（uat/docs/guideline.md）に合わせ、本当の失敗は早く落とす
   * - タイムアウト・net::ERR_* は 3 回: コールドスタートや一時的な遅延でよく出る（docs/runbook.md の「失敗したとき」）
   * expect の失敗（Timed out ... waiting for expect）は対象外にしている。中身が違うときにも出るので、バグを流し直しで隠さない
   */
  retries: process.env.CI
    ? [{ count: 1 }, { count: 3, condition: /Timeout \d+ms exceeded|Test timeout of \d+ms exceeded|net::ERR_/ }]
    : 0,
  /* Opt out of parallel tests on CI. */
  workers: process.env.CI ? 1 : undefined,
  /* Reporter to use. See https://playwright.dev/docs/test-reporters */
  /* json はダッシュボード（regression-result）の元データ。リポジトリのルートの dashboards/scripts/build-regression-result.py で読む */
  reporter: [['html'], ['json', { outputFile: 'reports/results.json' }]],
  /* Shared settings for all the projects below. See https://playwright.dev/docs/api/class-testoptions. */
  use: {
    /* 接続先は BASE_URL で切り替える（ローカル → ステージング → 本番） */
    baseURL: process.env.BASE_URL ?? environments.local,
    navigationTimeout: 30_000,

    /* 失敗したテストのトレースを残す（デプロイ環境での flaky の調査用）. See https://playwright.dev/docs/trace-viewer */
    trace: 'retain-on-failure',
  },

  /* Configure projects for major browsers */
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
});
