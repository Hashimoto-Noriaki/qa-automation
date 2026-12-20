# next-article-share-app の技術についての外の資料

[next-article-share-app](https://github.com/Hashimoto-Noriaki/next-article-share-app) が使っている技術について、外のサイトにある資料をテーマごとに集める。書式は [insights の README](../README.md#next-article-share-appテーマmd)。

## アプリが使っている技術

2026-12-21 に、アプリの `package-lock.json`（`2d77cb8`。いまのステージングと同じ commit）で確かめた。勧告や既知の不具合は、この表の lock のバージョンと突き合わせる（`package.json` の `^` の範囲では、入っているバージョンが分からないため）。アプリの lock が変わったら、表と commit を直す。

| 技術 | バージョン（lock） | 用途 |
| --- | --- | --- |
| Next.js | 15.5.29 | フレームワーク（App Router・Server Actions） |
| React・React DOM | 19.1.0 | UI |
| NextAuth（Auth.js、`next-auth`） | 5.0.0-beta.31 | 認証。Better Auth への移行を検討中（app#523） |
| `@auth/core` | 0.41.1 | `next-auth` の依存。Auth.js の勧告はこちらにも出る |
| `@auth/prisma-adapter` | 2.11.1 | Auth.js と Prisma をつなぐ |
| Prisma（`prisma`・`@prisma/client`） | 7.1.0 | ORM（`@prisma/adapter-pg`） |
| Zod | 4.1.13 | 入力チェック |
| Cloudinary | 2.9.0 | 画像のアップロード（外部 E2E の対象外） |
| Vercel | - | ホスティング（ステージングと本番は別プロジェクト）。Cloud Run への移行も検討中 |
| Neon | - | DB（PostgreSQL。ステージングと本番はブランチで分ける） |
| Jest・Testing Library・Storybook・Playwright | - | アプリ側のテスト |

## テーマ

| ファイル | 集めるもの | 例 |
| --- | --- | --- |
| `security.md` | セキュリティの勧告・脆弱性・権限の不具合の事例 | Next.js・React・NextAuth の勧告、Server Actions・ミドルウェアでの認可の抜けの事例 |
| `auth.md` | 認証の移行の資料 | NextAuth v5 のベータの状況、Better Auth への移行の手順と落とし穴（app#523） |
| `hosting.md` | ホスティング・DB の障害・制限・仕様の変更 | Vercel・Neon・Cloud Run の障害の報告、コールドスタート、無料枠の制限 |
| `testing.md` | Next.js のアプリのテストの事例 | App Router・Server Actions の E2E・単体テストの書き方、外部 E2E の事例 |

テーマは足してよい。足したらこの表に行を足す。
