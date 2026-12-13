# UAT キット（next-article-share-app）

[next-article-share-app](https://github.com/Hashimoto-Noriaki/next-article-share-app) の受け入れテストを流すキット。設計は [../docs/design.md](../docs/design.md)、進め方は [uat/docs/guideline.md](../../uat/docs/guideline.md) と [uat/README.md](../../uat/README.md)（このアプリでの読み替え）。

独立した Playwright プロジェクト。コマンドはこのディレクトリで実行する。

```bash
npm install && npx playwright install chromium

npm run selftest                                   # キットの自己テスト（アプリに繋がない）
npm run typecheck                                  # 型チェック
node scripts/run.mjs login stg                     # ログイン状態を作る（UAT_EMAIL / UAT_PASSWORD）
node scripts/run.mjs stg tickets/<日付>/<Issue>    # 自己テスト → チケットの spec → 判定案
node scripts/summary.mjs tickets/<日付>/<Issue> stg [実行ID]  # 判定案を作り直す
```

- 本番は `UAT_PROD_URL`（リポジトリに書かない）と、人が了承した印の `--prod-ok` が要る
- ローカル（`local`）で流すにはアプリの起動が要る。ユーザーの指示なしにアプリをローカル起動しない（AGENTS.md）

## このアプリでの読み替え

| design.md | このアプリでは |
| --- | --- |
| チケット | アプリのリポジトリの GitHub Issue。ディレクトリは `tickets/<YYYYMMDD>/<Issue 番号>/` |
| 本番で操作してよい組織 | 組織は無い。接続先のホスト以外への画面の移動を止める（どの環境でも） |
| 管理画面の禁止 | 管理画面は無い |
| 本番での書き込み | 止める（POST / PUT / PATCH / DELETE）。ログイン操作の間だけ許す（`login.setup.ts`）。書き込みが要る TC は本番では `notExecutable` にする |
| ログイン | `UAT_EMAIL` / `UAT_PASSWORD` を環境変数で渡し、`.auth/<環境>.json`（git 管理外）に保存して使い回す。パスワードは AI に渡さない。入力は録画しない |
| 準備用の API | 無い（更新は Server Actions）。画面で作り、依頼票ごとに 1 回作って使い回す |
| 機能の ON/OFF | 無い |
| 流し直し | `retries: 0`。書き込みのある TC を流し直すかは人が決める |

## キットの中身

| ファイル | 役割 |
| --- | --- |
| `_kit/env.ts` | 環境（`UAT_ENV`）・接続先・実行 ID（`UAT_RUN_ID`）・spec の場所とテスト名からチケットと TC を決める |
| `_kit/policy.ts` | 操作の制限。止めた通信は記録し、テストを失敗にする |
| `_kit/actor.ts` | 録画つきの操作者（`test` の `actor` fixture）。情報パネル・カーソル・字幕・待ち時間・画像・タブごとの動画・通信の記録・使った URL。後片付けで判定案を出し、証跡を振り分ける |
| `_kit/verdict.ts` | 判定の印（`needsConfirmation` など）と、印から判定案を出す `judge` |
| `_kit/ui/auth.ts` | ログインの画面操作（e2e の helper の写し） |
| `_kit/login.setup.ts` | ログイン状態を作る |
| `_kit/fixtures.md` | テストデータの台帳 |
| `_kit/templates/` | チケットの README・リリースごとの 1 枚・報告文の型 |
| `scripts/run.mjs` | 流す入口（Node） |
| `scripts/summary.mjs` | 実行結果 → 判定案とお願いの一覧 |
| `selftest/` | キットの自己テスト。偽のサイトで、パネル・画像・通信の記録・本番の制限・判定案・証跡の振り分けを確かめる |
| `tickets/` | 依頼票ごとの README と spec（書き方は [tickets/README.md](tickets/README.md)） |

まだ無いもの: `api-evidence`（API の TC が無い）、`pr-status`、`publish` / `download`（証跡の共有先が未決）、`agent-logs`、`skill-draft/`、夜間の自動実行。

## 証跡

`tickets/<日付>/<Issue>/evidence/<環境>/` に置く（git 管理外）。形は design.md 6 章。

- 期待結果まで通った実行（PASS・要確認）は `TC<番号>/` の直下。前の正しい証跡は `TC<番号>/old/<実行ID>/` に退ける
- それ以外（FAIL・未実施・実行不能、操作の制限で止めたもの）は `TC<番号>/NG/<実行ID>-<判定案>/`
- 判定案の一覧は `summary/summary-<実行ID>.md`
