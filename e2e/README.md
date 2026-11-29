# E2E（ケースごとの自動テスト）

テストケース台帳のケース 1 件ずつを、自動テストにして流す置き場。
「想定していなかった壊れ方」を探す探索的テストは、ここではなく `exploratory/` に置く。

## プロジェクト

| ディレクトリ | 対象 | ツール |
| --- | --- | --- |
| [playwright-next-article-share-app](playwright-next-article-share-app/) | [next-article-share-app](https://github.com/Hashimoto-Noriaki/next-article-share-app)（外部 E2E） | Playwright |
| [maestro-line-official](maestro-line-official/) | エルメ（L Message）で運用する公式 LINE（Android の LINE アプリ）。枠だけ・[#46](https://github.com/Hashimoto-Noriaki/qa-automation/issues/46) | Maestro |

## 決まりごと

- ディレクトリ名は `<ツール>-<アプリ>` にし、`e2e/` の直下に並べる（例: `playwright-next-article-share-app`、`maestro-<アプリ>`）。`<アプリ>/<ツール>/` の 2 階層にはしない
- プロジェクトはそれぞれ独立させる。ルートに `package.json` は無く、ワークスペースでもない。コマンドは各プロジェクトのディレクトリで実行する
- テストケースの運用ルールと registry（ケース ID と自動テストの対応表）は、各プロジェクトの `test-management/` に置く
- テスト名は `[ケースID] タイトル` にする。テストを足す・消す・移す PR では registry も直す

## プロジェクトを足すとき

1. `e2e/<ツール>-<アプリ>/` を作り、その中で `npm init playwright@latest` など（Maestro なら `config.yaml` と `flows/`）で初期化する
2. `test-management/README.md`（運用ルール）を置く。既存のプロジェクトのものを写して直すと早い
3. この README の「プロジェクト」の表、ルートの `README.md` の「構成」、`AGENTS.md` に行を足す

## Playwright CLI

各プロジェクトのディレクトリで実行する。プロジェクト独自のスクリプト（`npm run test:smoke` など）は、各プロジェクトの README を見る。

| コマンド | 内容 |
| --- | --- |
| `npx playwright test` | 全テストを実行 |
| `npx playwright test tests/smoke/auth.spec.ts` | ファイルを指定して実行 |
| `npx playwright test -g "テスト名の一部"` | テスト名で絞り込んで実行 |
| `npx playwright test --headed` | ブラウザを表示して実行 |
| `npx playwright test --debug` | Playwright Inspector でステップ実行 |
| `npx playwright test --project=chromium` | プロジェクト（ブラウザ）を指定して実行 |
| `npx playwright test --reporter=list` | 結果をターミナルに一覧表示 |
| `npx playwright test --last-failed` | 前回失敗したテストだけ再実行 |
| `npx playwright show-report` | HTML レポートを開く |
| `npx playwright show-trace <trace.zip>` | トレースを開く（失敗時の調査） |
| `npx playwright codegen <URL>` | 操作を記録してテストコードを生成 |
| `npx playwright --version` | バージョン確認 |
