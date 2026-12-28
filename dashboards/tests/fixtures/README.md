# テストの入力の例（dashboards）

`dashboards/tests/` のテストが読む、小さな入力の例。実際のケース・Issue ではない（ID とタイトルはテスト用に作ったもの）。

| ファイル | 何の代わりか |
| --- | --- |
| `results.json` | Playwright の json reporter の出力（`reports/results.json`） |
| `results-list-only.json` | `npx playwright test --list` で上書きされた `reports/results.json`（全件 skipped・`results` が空。#120） |
| `ledger.csv` | 台帳の「CSV で書き出す」の CSV |
| `registry/auth/TEST_CASE_ID_REGISTRY.md` | `test-management/<機能>/TEST_CASE_ID_REGISTRY.md` |
| `priority-table.md` | `risk/<アプリ>/priority-table.md`（4 章だけを読む） |
| `issues.json` | `gh issue list --json ...` の出力 |
| `insights/sources.md` | `insights/industry/sources.md`（知らない見出し・入れなかったもの・参考の表・休止・古い確認日を含む） |
| `insights/2026/2026-12.md` | `insights/industry/YYYY/YYYY-MM.md`（月ごとのまとめ） |
| `insights/2026/README.md` | 月ごとのまとめではないファイル（読まないことを確かめる） |

値を変えるときは、テストの期待値も同じ PR で直す。
