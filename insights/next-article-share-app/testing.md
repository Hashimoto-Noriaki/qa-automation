# テスト（next-article-share-app）

Next.js のアプリのテストの書き方・事例の資料。書式は [insights の README](../README.md#next-article-share-appテーマmd)。新しいものを上に足す。

テストの今のつくり:

- アプリのリポジトリ（`2d77cb8`）: Jest と Testing Library の単体テスト（17 ファイル）と、Playwright の E2E（`e2e/`。CI では `npm run build:ci && npm start` で本番ビルドを立てて流す）
- このリポジトリ: 外部 E2E（`e2e/playwright-next-article-share-app`。URL だけを前提に、ステージングに向けて流す）と探索的テスト（`exploratory/`）。書き込むテストは、テストごとに使い捨てのユーザーを作って後片付けで退会させる（`fixtures/index.ts` の `testUser`）

## 2026-12-21 の確認

### Next.js: async の Server Components は単体テストのツールが対応しきれていないので、E2E で確かめる

- 出典: <https://nextjs.org/docs/app/guides/testing> （Next.js のドキュメント、2026-02-03 更新）、<https://nextjs.org/docs/app/guides/testing/jest> （同、2026-08-25 更新）
- 取った日: 2026-12-21
- 分類: ドキュメント
- 要点: テストの種類として単体・コンポーネント・結合・E2E・スナップショットを挙げ、ツールは Cypress・Playwright（E2E）、Vitest・Jest（単体）を紹介している。async の Server Components は React で新しく、Jest は対応していない。同期の Server・Client Components は単体テストできるが、async のものは E2E で確かめるよう勧めている
- アプリへの影響: アプリの画面の多くは async の Server Components（例: `ArticleDetailPageTemplate`・`DraftsPageTemplate` は中で `await auth()` を呼ぶ）。権限のチェックはこの中にあるので、Jest では確かめにくく、E2E が主な確かめ方になる。12 月にステージングで見つかった権限の不具合 3 件（app#527・#528・#531）も、外部 E2E の権限のテストで見つかった
- 次の行動: 何もしない（外部 E2E で権限を見る今の方針の裏付けとして残す。アプリの単体テストとの役割分担は、アプリの docs（app#525 で追記済み）に書いてある）

### Next.js: Playwright は本番ビルドに向けて流すのを勧めている

- 出典: <https://nextjs.org/docs/app/guides/testing/playwright> （Next.js のドキュメント、2026-12-02 更新）
- 取った日: 2026-12-21
- 分類: ドキュメント
- 要点: 実際の動きに近づけるため、`npm run build` と `npm run start` の本番ビルドに向けてテストを流すよう勧めている（`webServer` で開発サーバーを立てる方法も書いてある）。実験的な機能として、画面の移動をテストする `@next/playwright` の `instant()` と、本番ビルドでテスト用の API を出す `experimental.exposeTestingApiInProductionBuild` がある。後者は専用のテストサーバーでだけ有効にし、利用者が使う本番のデプロイでは無効のままにするよう注意書きがある
- アプリへの影響: アプリの E2E は CI で本番ビルドに向けて流していて、勧めに合っている。外部 E2E はデプロイしたステージングに向けて流すので、これも本番ビルド。`exposeTestingApiInProductionBuild` は、外部 E2E が使う理由は無く、本番で有効になっていたら危ない（テスト用の API が外から叩ける）
- 次の行動: 様子を見る（アプリが `exposeTestingApiInProductionBuild` を使い始めたら、ステージング・本番で有効になっていないかを外から確かめるケースを台帳に足すか考える）

### Playwright: サーバー側の状態を変えるテストは、ワーカーごとに別のアカウントを使う

- 出典: <https://playwright.dev/docs/auth> （Playwright のドキュメント。ページに日付の記載なし）
- 取った日: 2026-12-21
- 分類: ドキュメント
- 要点: ログインの状態を `storageState` に保存し、setup のプロジェクトで 1 回だけログインして使い回すのが基本。ただし、サーバー側の状態を変えるテストでは、テストどうしがぶつからないよう、並列のワーカーごとに別のアカウントを使う（`testInfo.parallelIndex` で分ける）。状態のファイルには Cookie などが入るので、`.gitignore` に入れる
- アプリへの影響: 外部 E2E は、書き込むテストごとに使い捨てのユーザーを作るので、ワーカーごとより厳しく分けている（ぶつからない代わりに、新規登録の分だけ遅い）。`storageState` の使い回しは使っていない。読み取りだけのテストでログインが要るもの（AUTH-007〜009 の `@smoke` 版、本番の固定アカウントができたら）では、`storageState` を使うと速くなる
- 次の行動: 様子を見る（本番の固定のテストアカウントができて `@smoke` に AUTH-007〜009 を足すとき（#59）に、setup のプロジェクトと `storageState` を使う。状態のファイルは `.gitignore` に入れる）

### Next.js: Playwright の実験的なテストモードで、サーバー側の fetch をモックできる

- 出典: <https://github.com/vercel/next.js/tree/canary/packages/next/src/experimental/testmode/playwright> （Next.js のリポジトリの README。日付の記載なし）
- 取った日: 2026-12-21
- 分類: ドキュメント
- 要点: `next.config` に `experimental: { testProxy: true }` を入れ、`next/experimental/testmode/playwright` の `defineConfig` を使うと、テストの中で `next.onFetch()` を使って、サーバー側とクライアント側の外部への `fetch` をモックできる（MSW とも組み合わせられる）。名前のとおり実験的な機能
- アプリへの影響: 外部 E2E では使えない。アプリの設定を変えてアプリを自分で立てる必要があり、デプロイしたステージングに向けて流す外部 E2E とは合わない。アプリの E2E で、Cloudinary（画像のアップロード）など外部のサービスをモックしたいときには使えるかもしれない（外部 E2E では画像のアップロードは対象外）
- 次の行動: 何もしない（外部 E2E には関係ない。アプリの E2E で外部のサービスをモックしたくなったら、アプリの Issue で提案する）
