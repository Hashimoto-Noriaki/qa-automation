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

値を変えるときは、テストの期待値も同じ PR で直す。
