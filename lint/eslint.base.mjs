// Playwright のプロジェクト（e2e/playwright-*・exploratory/*）で共通の ESLint の設定（#109）。
//
// ルートに package.json を置かない決まりなので、このファイルはパッケージを import しない。
// 各プロジェクトの eslint.config.mjs が自分の node_modules から読んだプラグインを渡して呼ぶ:
//
//   import js from '@eslint/js';
//   import tseslint from 'typescript-eslint';
//   import playwright from 'eslint-plugin-playwright';
//   import prettier from 'eslint-config-prettier';
//   import comments from '@eslint-community/eslint-plugin-eslint-comments/configs';
//   import base from '../../lint/eslint.base.mjs';
//   export default base({ js, tseslint, playwright, prettier, comments, tsconfigRootDir: import.meta.dirname });
//
// exploratory（自動の探索的テスト）は crawler: true を渡す。クローラーは画面ごとのテストではなく、
// リンクを集める $$eval・どの画面でも使える待ち方・巡回の条件分岐・expect の無いテスト（結果はレポートに出す）が作りどおりなので、
// それに当たるルールだけを外す（下の CRAWLER_OFF）。await の付け忘れ・.only・force などはそのまま効かせる。
//
// ルールを変えるときはここだけを直す（プロジェクトごとに書き写さない。#106 の比較でも同じルールで見るため）。

/** テストとクローラーのコード（Playwright の API を使うファイル） */
const PLAYWRIGHT_FILES = ['tests/**/*.ts', 'fixtures/**/*.ts', 'helpers/**/*.ts', 'src/**/*.ts'];

/** テストのコードだけ（外部 E2E の決まり: 利用者と同じ操作だけで確かめる） */
const TEST_FILES = ['tests/**/*.ts', 'fixtures/**/*.ts', 'helpers/**/*.ts'];

/**
 * 利用者にはできない操作。AI が書いた E2E が、これでテストを通してしまう例がある
 * （食べログ https://tech-blog.tabelog.com/entry/advent-calendar-20261207 、#109 のコメント）。
 * 画面の状態を読むだけのとき（XSS の検査など）は、行ごとに理由を書いて無効にする:
 *   // eslint-disable-next-line no-restricted-syntax -- 読むだけ（DOM を書き換えない）
 */
const USER_IMPOSSIBLE = [
  {
    selector: 'CallExpression[callee.property.name=/^(evaluate|evaluateAll|evaluateHandle)$/]',
    message:
      'ページの中で JavaScript を動かすと、利用者にはできない操作でテストが通ることがあります。画面の文言・ロール・data-testid で確かめてください。読むだけなら理由を書いて行ごとに無効にします',
  },
  {
    selector: "CallExpression[callee.property.name='dispatchEvent']",
    message: 'dispatchEvent は利用者の操作ではありません。click() などの操作を使ってください',
  },
  {
    selector: "CallExpression[callee.property.name='addInitScript']",
    message: 'ページに JavaScript を差し込むと、利用者の環境と違う状態でテストすることになります',
  },
  {
    selector: 'CallExpression[callee.property.name=/^(route|routeFromHAR)$/]',
    message: '通信を差し替えると、本物の API の応答でテストしていないことになります（外部 E2E では使わない）',
  },
];

/** クローラー（exploratory）で外すルール。理由は冒頭 */
const CRAWLER_OFF = {
  'playwright/no-eval': 'off',
  'playwright/no-networkidle': 'off',
  'playwright/no-wait-for-timeout': 'off',
  'playwright/no-conditional-in-test': 'off',
  'playwright/no-conditional-expect': 'off',
  'playwright/expect-expect': 'off',
};

export default function base({ js, tseslint, playwright, prettier, comments, tsconfigRootDir, crawler = false }) {
  return tseslint.config(
    { ignores: ['node_modules/', 'test-results/', 'playwright-report/', 'blob-report/', 'reports/', 'results/'] },
    { linterOptions: { reportUnusedDisableDirectives: 'error' } },

    // 無効化のコメント（eslint-disable）の決まり。ルールを外すときは必ず理由を書く（-- の後ろ）。
    // AI が書いたテストが、理由も書かずにルールを外して通るのを防ぐ（#109）。
    // ルール名の無い無効化（ファイル全体を丸ごと外すなど）も禁止する
    comments.recommended,
    {
      rules: {
        '@eslint-community/eslint-comments/require-description': ['error', { ignore: [] }],
        '@eslint-community/eslint-comments/no-unlimited-disable': 'error',
      },
    },

    js.configs.recommended,
    ...tseslint.configs.recommendedTypeChecked,
    {
      languageOptions: {
        parserOptions: { projectService: true, tsconfigRootDir },
      },
      rules: {
        // 浮いた Promise（await の付け忘れ）。Playwright の操作は await しないと結果を待たずに進む
        '@typescript-eslint/no-floating-promises': 'error',
        '@typescript-eslint/no-misused-promises': 'error',
        '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
      },
    },
    // JavaScript のファイル（scripts/lib/*.js・この設定ファイル）は型の情報を使わない
    {
      files: ['**/*.js', '**/*.mjs', '**/*.cjs'],
      ...tseslint.configs.disableTypeChecked,
    },
    {
      files: ['**/*.js', '**/*.cjs'],
      languageOptions: {
        sourceType: 'commonjs',
        globals: {
          require: 'readonly',
          module: 'writable',
          process: 'readonly',
          console: 'readonly',
          __dirname: 'readonly',
        },
      },
      rules: { '@typescript-eslint/no-require-imports': 'off' },
    },

    {
      files: PLAYWRIGHT_FILES,
      ...playwright.configs['flat/recommended'],
      rules: {
        ...playwright.configs['flat/recommended'].rules,
        'playwright/missing-playwright-await': 'error',
        'playwright/no-focused-test': 'error',
        // 条件つきの skip（許可していないホストで書き込み系を飛ばす など）は使ってよい
        'playwright/no-skipped-test': ['error', { allowConditional: true }],
        'playwright/no-wait-for-timeout': 'error',
        'playwright/no-page-pause': 'error',
        'playwright/no-force-option': 'error',
        'playwright/no-eval': 'error',
        'playwright/no-element-handle': 'error',
        'playwright/no-networkidle': 'error',
      },
    },
    {
      files: TEST_FILES,
      rules: { 'no-restricted-syntax': ['error', ...USER_IMPOSSIBLE] },
    },
    ...(crawler ? [{ files: PLAYWRIGHT_FILES, rules: CRAWLER_OFF }] : []),

    // 書き方（インデント・クォートなど）は Prettier に任せる。ぶつかるルールを切るので最後に置く
    prettier,
  );
}
