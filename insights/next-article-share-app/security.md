# セキュリティ（next-article-share-app）

アプリが使っている技術のセキュリティの勧告・脆弱性・権限の不具合の事例。書式は [insights の README](../README.md#next-article-share-appテーマmd)。新しいものを上に足す。

## 2026-12-21 の確認

[GitHub Advisory Database](https://github.com/advisories) で、アプリの `package-lock.json`（`2d77cb8`、いまのステージングと同じ commit）のバージョンに当たる勧告を引いた（`gh api "/advisories?ecosystem=npm&affects=<パッケージ>@<バージョン>"`）。

| パッケージ | lock のバージョン | 当たった勧告 |
| --- | --- | --- |
| next | 15.5.29 | なし |
| react・react-dom | 19.1.0 | なし |
| next-auth | 5.0.0-beta.31 | 4 件（下の 4 件。どれも 5.0.0-beta.32 で直っている） |
| @auth/core | 0.41.1 | 3 件（next-auth と同じ勧告。0.41.3 で直っている） |
| zod | 4.1.13 | 1 件（4.6.6 で直っている） |
| @prisma/client・prisma | 7.1.0 | なし |
| @auth/prisma-adapter | 2.11.1 | なし |
| cloudinary | 2.9.0 | なし |
| react-markdown | 10.1.0 | なし |
| cookies-next | 6.1.1 | なし |

「影響」はアプリのコード（`2d77cb8`）を読んで判断した。どの勧告も、ステージング・本番に向けて試してはいない（DoS などの攻撃にあたる操作は外部 QA の範囲でしない）。

### Auth.js: OAuth の state・nonce・PKCE の Cookie がプロバイダーに結び付いていない（GHSA-x445-f3h2-j279）

- 出典: <https://github.com/advisories/GHSA-x445-f3h2-j279> （GitHub Advisory Database、CVE-2026-73419、2026-07-23）
- 取った日: 2026-12-21
- 分類: 勧告
- 重大度: 中
- 影響するバージョン: next-auth 5.0.0-beta.1〜5.0.0-beta.31、@auth/core 0.41.2 以下。アプリは 5.0.0-beta.31・0.41.1 で**当たる**
- 要点: OAuth のコールバックの確認に使う Cookie が、どのプロバイダーで作ったものかを確かめていない。複数の OAuth プロバイダーを使い、ログイン中に別のプロバイダーをつなげられるアプリでは、攻撃者の別プロバイダーのアカウントを被害者のユーザーにつなげられるおそれがある
- アプリへの影響: **あるかもしれない**。GitHub と Google の 2 つの OAuth プロバイダーを使い、どちらも `allowDangerousEmailAccountLinking: true`（`src/external/auth/config.ts`）。ログイン中に別のプロバイダーをつなぐ画面があるか、各プロバイダーが PKCE を使っているかは未確認。OAuth は外部 E2E の対象外（AUTH-010・011）なので、テストでは確かめられない
- 次の行動: Issue にした（[app#539](https://github.com/Hashimoto-Noriaki/next-article-share-app/issues/539)。next-auth を 5.0.0-beta.32 以上に上げる。下の 3 件も同じ更新で直る）

### Auth.js: 設定のエラーで auth オブジェクトがエラーで埋まり、存在だけを見る認可が素通りになる（GHSA-8fpg-xm3f-6cx3）

- 出典: <https://github.com/advisories/GHSA-8fpg-xm3f-6cx3> （GitHub Advisory Database、CVE-2026-73421、2026-07-23）
- 取った日: 2026-12-21
- 分類: 勧告
- 重大度: 重大
- 影響するバージョン: next-auth 5.0.0-beta.0〜5.0.0-beta.31。アプリは 5.0.0-beta.31 で**当たる**
- 要点: Auth.js の設定にサーバー側のエラーがあると（`AUTH_SECRET` が無いなど）、`auth` が `null` ではなくエラーのオブジェクトになる。`!!auth` や `if (req.auth)` のように「あるかどうか」だけで認可しているアプリは、ログインしていない人も通してしまう
- アプリへの影響: **無い見込み**。middleware の認可（`src/external/auth/auth.config.ts`）は `!!auth?.user` で、`user` があるかを見ている。エラーのオブジェクトには `user` が無いので、ログインしていない扱いになる。サーバー側の各画面・Server Actions も `session?.user?.id` を見ている（27 か所）。ただし、設定が壊れたときにログインできなくなる（閉じる側に倒れる）ことは、デプロイの後の `@smoke`（AUTH-001）で気づける
- 次の行動: [app#539](https://github.com/Hashimoto-Noriaki/next-article-share-app/issues/539) で一緒に直す（更新すれば影響の有無を考えなくてよくなる）

### Auth.js: メールの正規化が Unicode の正規化の前に確かめるため、似た文字の @ で別の宛先に送られる（GHSA-7rqj-j65f-68wh）

- 出典: <https://github.com/advisories/GHSA-7rqj-j65f-68wh> （GitHub Advisory Database、CVE-2026-73420、2026-07-23）
- 取った日: 2026-12-21
- 分類: 勧告
- 重大度: 重大
- 影響するバージョン: next-auth 5.0.0-beta.1〜5.0.0-beta.31、@auth/core 0.41.3 未満。アプリは next-auth 5.0.0-beta.31・@auth/core 0.41.1 で**当たる**
- 要点: メールのリンクでログインする機能（magic link）で、`@` に正規化される別の文字を含むアドレスがチェックを通り、ログインのリンクが攻撃者の宛先に届くおそれがある（アカウントの乗っ取り）
- アプリへの影響: **無い見込み**。アプリのプロバイダーは GitHub・Google・Credentials（メールとパスワード）で、Auth.js のメールのプロバイダーは使っていない。パスワードリセットのメールはアプリ独自の仕組みで、この勧告の対象ではない
- 次の行動: [app#539](https://github.com/Hashimoto-Noriaki/next-article-share-app/issues/539) で一緒に直す

### Auth.js: 壊れた Bearer の Authorization ヘッダーで getToken() が例外を投げる（GHSA-xmf8-cvqr-rfgj）

- 出典: <https://github.com/advisories/GHSA-xmf8-cvqr-rfgj> （GitHub Advisory Database、CVE-2026-73418、2026-07-23）
- 取った日: 2026-12-21
- 分類: 勧告
- 重大度: 高
- 影響するバージョン: next-auth 5.0.0-beta.0〜5.0.0-beta.31、@auth/core 0.41.3 未満。アプリは next-auth 5.0.0-beta.31・@auth/core 0.41.1 で**当たる**
- 要点: `getToken()` を自分で呼んでいて try/catch で囲んでいないと、壊れた `Authorization: Bearer` のヘッダーを付けたリクエスト 1 つで例外が起きる（サービス停止）
- アプリへの影響: **無い**。アプリのコードに `getToken()` の呼び出しは無い（`auth()` だけを使っている）
- 次の行動: [app#539](https://github.com/Hashimoto-Noriaki/next-article-share-app/issues/539) で一緒に直す

### Zod: 大きな配列を検証するとメモリを使い切る（GHSA-mrhx-c7xc-m3w5）

- 出典: <https://github.com/advisories/GHSA-mrhx-c7xc-m3w5> （GitHub Advisory Database、CVE-2023-54404、2026-10-01）
- 取った日: 2026-12-21
- 分類: 勧告
- 重大度: 高
- 影響するバージョン: zod 4.6.6 未満。アプリは 4.1.13 で**当たる**
- 要点: 配列のスキーマで、検証に失敗した要素ごとのエラーを上限なしにためるため、大きな配列を送られるとメモリを使い切って落ちる
- アプリへの影響: **あるかもしれない**。記事と下書きのスキーマ（`src/external/dto/article/article.dto.ts`）の `tags` が `z.array(z.string())` で、`.max(5)` は付いているが、要素ごとの検証が件数の確認より先に走るかは確かめていない。Server Actions の本文の大きさの上限（Next.js の既定は 1MB）で被害は小さくなる見込みだが、これも未確認
- 次の行動: Issue にした（[app#539](https://github.com/Hashimoto-Noriaki/next-article-share-app/issues/539)。zod を 4.6.6 以上に上げる。next-auth と同じ Issue にまとめた）

## メモ

- アプリには Dependabot がある（app の `Dependabot Updates`）が、上の勧告（next-auth は 2026-07 公開）の更新はまだ入っていない。next-auth はベータ版で、zod は 4.1 → 4.6 と上げ幅が大きいことが理由かもしれない。Dependabot のセキュリティ更新が有効かは未確認
