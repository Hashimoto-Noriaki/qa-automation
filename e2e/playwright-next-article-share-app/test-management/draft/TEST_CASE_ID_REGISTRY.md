# 下書き（DRF）

列と状態の意味は [README](../README.md#registry) を参照。

| No. | テストケース ID | 状態 | フローファイル | 自動化のメモ |
| --- | --- | --- | --- | --- |
| 1 | DRF-006 | 実装済 | `tests/regression/draft-permission.spec.ts` | 本番は対象外。持ち主役の使い捨てユーザーを別コンテキストで登録して下書きを保存し（`cleanupAlso` で後片付け）、`loggedInPage` から記事一覧・`/drafts`・`/drafts?id=`・`/drafts/{id}/edit`・`/articles/{id}` に下書きのタイトルが出ないことで確認。どこで見えたかを全部出すため `expect.soft`。**2026-11-30 時点のステージングでは `/drafts/{id}/edit` と `/articles/{id}` で見えるため落ちる**（[next-article-share-app#528](https://github.com/Hashimoto-Noriaki/next-article-share-app/issues/528)）。今の挙動には合わせない。修正がステージングに入ったら流して通ることを確かめる |
