# セキュリティ（next-article-share-app）

アプリが使っている技術のセキュリティの勧告・脆弱性・権限の不具合の事例。書式は [insights の README](../README.md#next-article-share-appテーマmd)。新しいものを上に足す。

## 2026-12-27 の確認

[セキュリティのニュースの 2026-12 のまとめ](../security/2026/2026-12.md)（#126）で当たったもの。アプリの commit は前回と同じ `2d77cb8`（`next` 15.5.29）。「影響」はアプリのコードを読んで判断し、ステージング・本番に向けて試してはいない。

### Next.js: 12 月のセキュリティリリース（15.5.31、2026-12-15）

- 出典: <https://nextjs.org/blog/december-2026-security-release> （Next.js のブログ、2026-12-15）。勧告は Next.js のリポジトリの勧告（`gh api /repos/vercel/next.js/security-advisories/<ID>`）で影響の範囲を確かめた。2026-12-27 の時点では GitHub Advisory Database（グローバル）にまだ載っていない
- 取った日: 2026-12-27
- 分類: 勧告
- 重大度: 高 5 件・中 3 件（下の表）
- 影響するバージョン: 15.x は 15.5.29 以下（勧告によって下限は 15.0.0・15.2.1・15.5.0）。15.5.31 で直った。アプリは 15.5.29 で 8 件とも**当たる**
- 要点: 下の表の 8 件。あわせて、middleware（Proxy）のすり抜けは今回から脆弱性として扱わず、普通のバグとして直す（認可は Server Components・Server Actions・Route Handlers などデータに近い所でする前提）
- アプリへの影響: **あるかもしれない**（2 件）。下の表
- 次の行動: Issue にする候補（`next` を 15.5.31 以上に上げる。[app#539](https://github.com/Hashimoto-Noriaki/next-article-share-app/issues/539) と同じ依存の更新でまとめるか、ユーザーに確認する）

| 勧告 | 重大度 | 内容 | アプリへの影響 |
| --- | --- | --- | --- |
| GHSA-4f2j-f7g9-g3gf | 高 | Server Action のリダイレクトの連鎖で、プラットフォームの資格情報が攻撃者のオリジンに漏れる | 無い見込み。Server Action からのリダイレクトはログアウト（`auth.action.ts` の `signOut({ redirectTo: '/login' })`）だけで、行き先の `/login` が外のオリジンへさらにリダイレクトすることは無い（middleware がログイン中の人を送るのは `/articles`）。勧告の条件の「アプリの中のパスを経て、攻撃者のオリジンへリダイレクトする」連鎖が作れない |
| GHSA-rq6j-fh97-5944 | 高 | `distDir` を公開のディレクトリと重ねると、ビルドの成果物と Server Action の暗号鍵が見える | 無い。`next.config.ts` に `distDir` が無い（既定の `.next`） |
| GHSA-88fg-wmqf-r2vf | 高 | ストリーミングの GET の Route Handler への HEAD で、メモリを上限なく使う | 無い見込み。Route Handler は `api/auth/[...nextauth]`・`api/upload` だけで、自分で書いたストリーミングの GET は無い |
| GHSA-8887-pcm3-cj28 | 高 | 画像の最適化で、細工した TIFF でサービス停止 | **あるかもしれない**。`next/image` を 4 か所で使い、`remotePatterns` に `res.cloudinary.com` がある。利用者がアップロードした画像（Cloudinary）は「攻撃者が中身を決められる、許可されたオリジンの画像」に当たる。Vercel の画像の最適化が Next.js の最適化の処理を通るかは未確認。Cloud Run に移ると自分のサーバーで処理するので当たる |
| GHSA-7v27-pfr2-q832 | 高 | 画像の最適化で、縦横比が極端な PNG でサービス停止 | **あるかもしれない**。上と同じ |
| GHSA-v7pf-f7p7-pj9g | 中 | App Router で、別オリジンへの `Link` の先読みで XSS | 無い見込み。`Link` の `href` はアプリが組み立てた内部のパスだけ。記事の本文の Markdown のリンクは `react-markdown` の `<a>` で、`Link` ではない |
| GHSA-v3w4-h9c5-whmh | 中 | 同じ名前のクエリのパラメーターを重ねて、middleware の認可をすり抜ける | 無い。middleware の認可（`auth.config.ts` の `authorized`）は `nextUrl.pathname` だけを見ていて、クエリで判断していない。各画面・Server Actions も `session?.user?.id` で確かめている（2026-12-21 の確認） |
| GHSA-ccxq-p9j9-rxm5 | 中 | Turbopack のフォントの取得が、侵害された認証局を信用する | 無い見込み。ビルドのときの通信の話で、動いているアプリへの攻撃ではない |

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
