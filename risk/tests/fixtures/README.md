# テストの入力の例（risk）

`risk/tests/` のテストが読む、小さな入力の例。実際の影響度リスト・台帳ではない（点数とケース ID はテスト用に作ったもの）。

| ファイル | 何の代わりか |
| --- | --- |
| `app/impact-list.tsv` | `risk/<アプリ>/impact-list.tsv` |
| `app/accepted-diffs.tsv` | `risk/<アプリ>/accepted-diffs.tsv` |
| `ledger.csv` | 台帳の「CSV で書き出す」の CSV |
| `registry/auth/TEST_CASE_ID_REGISTRY.md` | `test-management/<機能>/TEST_CASE_ID_REGISTRY.md` |

値を変えるときは、テストの期待値も同じ PR で直す。
