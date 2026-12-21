# 認証の移行（next-article-share-app）

認証ライブラリの移行の資料。アプリは NextAuth（Auth.js）v5 のベータ版（lock で 5.0.0-beta.31）を使っていて、Better Auth への移行を検討している（[app#523](https://github.com/Hashimoto-Noriaki/next-article-share-app/issues/523)）。書式は [insights の README](../README.md#next-article-share-appテーマmd)。新しいものを上に足す。

アプリの認証の今のつくり（`2d77cb8` のコードを読んだもの）:

- プロバイダー: GitHub・Google の OAuth（どちらも `allowDangerousEmailAccountLinking: true`）と、Credentials（メールとパスワード。bcryptjs のハッシュ）
- セッション: JWT（`strategy: 'jwt'`、7 日）。Prisma のアダプターも使う
- 認可: middleware（`authorized` コールバック）で `/articles`・`/drafts`・`/stocks`・`/settings`・`/tutorial` をログイン必須にし、`/login`・`/signup` はログイン済みなら `/articles` に飛ばす。各画面・Server Actions でも `session?.user?.id` を見る
- パスワードリセット: アプリ独自の仕組み（Auth.js のメールのプロバイダーではない）

## 2026-12-21 の確認

### Better Auth のメールとパスワードの認証は scrypt でハッシュし、hash・verify を差し替えられる

- 出典: <https://www.better-auth.com/docs/authentication/email-password> （Better Auth のドキュメント。ページに日付の記載なし）
- 取った日: 2026-12-21
- 分類: ドキュメント
- 要点: 既定のハッシュは scrypt。`emailAndPassword.password` に `hash` と `verify` を渡すと差し替えられる（例は Argon2id）。パスワードリセット（`sendResetPassword`・`requestPasswordReset`・`resetPassword`）が組み込みである。パスワードの長さの既定は 8〜128 文字
- アプリへの影響: アプリのパスワードは bcryptjs のハッシュ。`verify` を自前にすれば既存の bcrypt のハッシュを検証できそうだが、ドキュメントに bcrypt の例は無く、確かめていない。確かめられなければ、移行のときに全員のパスワードの再設定が要る。アプリ独自のパスワードリセットは、組み込みのものに置き換えられる見込み。パスワードの長さの既定（8 文字以上）がアプリの今の入力チェック（AUTH-005）と違えば、台帳のケースも直す
- 次の行動: 様子を見る（app#523 に着手するときに、bcrypt の `verify` を差し込めるかを最初に確かめる。結果をここに書き足す）

### Better Auth の公式の移行ガイド（Auth.js から）

- 出典: <https://www.better-auth.com/docs/guides/next-auth-migration-guide> （Better Auth のドキュメント。ページに日付の記載なし）
- 取った日: 2026-12-21
- 分類: 移行
- 要点: 「いまの構成で困っていなければ、急いで移る必要はない」と冒頭にある。Better Auth も JWT（ステートレス）と DB のセッションの両方に対応している。ルートハンドラは `/api/auth/[...nextauth]` から `/api/auth/[...all]` に変わる。DB のモデルは列の名前と型が変わる（User の `emailVerified` が日時から真偽値に、Account の `provider` → `providerId` など、VerificationToken → `verification`）。**パスワードは Account のテーブルに `providerId: "credential"` で持つ必要があり、無いとパスワードでログインできない**。リソースの保護は middleware（Proxy）ではなく、各ページ・ルートで確かめる方針を勧めている。OAuth のコールバック URL の変更と、Cookie のキャッシュについては書かれていない
- アプリへの影響:
  - アプリはパスワードを User の側（`user.password`）に持っている。移行するときは Account に `credential` の行を作り直すデータ移行が要る
  - middleware でのログイン必須の判定をやめて各画面に寄せると、未ログインで開いたときの挙動（`/login` へのリダイレクト）が変わるおそれがある。外部 E2E の AUTH-001（未ログインで認証必須のページ → `/login`）と AUTH-009（ログイン済みで `/login`・`/signup` → `/articles`）は、まさにこの挙動を見ている
  - OAuth のコールバック URL は GitHub・Google の設定画面に登録してあるので、変わるなら両方で直す。OAuth は外部 E2E の対象外（AUTH-010・011）なので、手動の確認が要る
  - 外部 E2E と探索的テストは、ログインを画面の操作だけで行っていて、Auth.js の Cookie の名前や `/api/auth` の URL には依存していない（2026-12-21 に grep で確認）。移行してもテストのコードは変わらない見込み
- 次の行動: 様子を見る（app#523 に着手したら、移行の PR をステージングに出したところで外部 E2E を全件流す。特に AUTH-001〜009・USR-006（退会）・権限のケース）

### Auth.js は Better Auth のチームに移り、セキュリティの修正だけが続く

- 出典: <https://www.better-auth.com/blog/authjs-joins-better-auth> （Better Auth のブログ、Bereket Engida、2025-09-22）、<https://github.com/nextauthjs/next-auth/discussions/13252> （Auth.js の GitHub Discussions、2025-09-26）
- 取った日: 2026-12-21
- 分類: 移行
- 要点: Auth.js は Better Auth のチームが保守する。既存の利用者はそのまま使い続けられ、セキュリティの修正と緊急の問題は対応が続く。新しいプロジェクトには Better Auth を強く勧めている（例外は DB なしのステートレスなセッションで、これも Better Auth に入った）。Discussion で v5 の安定版について聞かれたメンテナーは、2025-09-27 に「v5 にすぐの計画は無いが、両方のバージョンを保守する」、2025-10-28 に「近いうちに知らせる」と答えている（読めた範囲では、その後の確定した回答は無かった）
- アプリへの影響: npm の next-auth は 2026-12-21 の時点でも `latest` が 4.24.15、`beta` が 5.0.0-beta.32（2026-07-20）で、v5 の安定版は出ていない。ベータの更新は 2025-10（beta.30）→ 2026-04（beta.31）→ 2026-07（beta.32）とまばらで、修正はセキュリティのものが中心。v5 のまま使い続けても、セキュリティの修正は追える（app#539 で beta.32 に上げる）
- 次の行動: 様子を見る（app#523 で移るかを決める材料。移らない場合も、ベータの更新と勧告は `security.md` で追う）

### Better Auth の勧告の数（移るときに見ておくこと）

- 出典: <https://github.com/advisories?query=better-auth> （GitHub Advisory Database。`gh api "/advisories?ecosystem=npm&affects=better-auth@<バージョン>"` で数えた）
- 取った日: 2026-12-21
- 分類: 勧告
- 影響するバージョン: 最新の 1.7.31 に当たる勧告は 0 件。古いバージョンには多く、1.0.0 に 19 件・1.3.0 に 15 件・1.4.0 に 16 件・1.6.0 に 13 件が当たる
- 要点: Better Auth は更新が速く（`latest` は 1.7.31、2026-12-18 に更新）、古いバージョンに当たる勧告が多い。移ったあとは、新しいバージョンに追いつき続けることが前提になる
- アプリへの影響: 今は使っていないので影響は無い。移るなら、Dependabot などで更新が止まらないようにすることが条件になる（今の next-auth は、7 月の勧告の更新がまだ入っていない。app#539）
- 次の行動: 様子を見る（app#523 で移ると決めたら、Dependabot のセキュリティ更新が効いているかを先に確かめる）
