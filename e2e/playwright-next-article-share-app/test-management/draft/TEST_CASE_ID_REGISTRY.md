# 下書き（DRF）

列と状態の意味は [README](../README.md#registry) を参照。

| No. | テストケース ID | 状態 | フローファイル | 自動化のメモ |
| --- | --- | --- | --- | --- |
| 1 | DRF-006 | 実装済 | `tests/regression/draft-permission.spec.ts` | 本番は対象外。持ち主役の使い捨てユーザーを別コンテキストで登録して下書きを保存し（`cleanupAlso` で後片付け）、`loggedInPage` から記事一覧・`/drafts`・`/drafts?id=`・`/drafts/{id}/edit`・`/articles/{id}`・`/articles/{id}/edit` に下書きのタイトルが出ないことで確認。どこで見えたかを全部出すため `expect.soft`。自動化した時点のステージングでは `/drafts/{id}/edit` と `/articles/{id}` で見えて落ちた（[next-article-share-app#528](https://github.com/Hashimoto-Noriaki/next-article-share-app/issues/528)）。#529 の修正後、2026-11-30 にステージングで passed。`/articles/{id}/edit` は、コード上は下書きの内容が出る作りだったため（[next-article-share-app#527](https://github.com/Hashimoto-Noriaki/next-article-share-app/issues/527)）、app#535 の修正後の 2026-12-13 に足して passed |
| 2 | DRF-004 | 実装済 | `tests/regression/draft-publish.spec.ts` | 本番は手動。`loggedInPage` で下書きを保存し、下書き一覧の「編集する」から開いて「公開する」。`/articles` に遷移し、一覧に出ること・詳細でタイトルと本文が出ること・下書き一覧から消える（「下書きはありません」が出る）ことで確認。公開した記事は `testUser` の退会で消える |
| 3 | DRF-001 | 実装済 | `tests/regression/draft-save.spec.ts` | 本番は手動。`loggedInPage` の記事作成画面で「下書き保存」し、`/drafts` に遷移して一覧に出ることで確認。台帳の期待結果に加えて、開くとタイトル・タグ・本文が保存したとおりに入っていること（IMP-021: 下書きの内容が消える）も確かめる |
| 4 | DRF-003 | 実装済 | `tests/regression/draft-edit.spec.ts` | 本番は手動。`loggedInPage` で下書きを保存し、一覧の「編集する」から開いてタイトルと本文を変えて「下書き保存」。一覧が変更後のタイトルになり変更前が消えること、開き直すと変更後のタイトル・本文が入っていること（IMP-021: 古い内容に戻る）で確認 |
| 5 | DRF-005 | 実装済 | `tests/regression/draft-delete.spec.ts` | 本番は手動。`loggedInPage` で下書きを保存し、一覧の「下書きを削除する」から確認ダイアログ（「この下書きを削除しますか？」）を承認。「下書きはありません」が出てタイトルが消えること、再読み込み後も 0 件であることで確認 |
| 6 | DRF-002 | 実装済 | `tests/regression/draft-list.spec.ts` | 台帳では本番も自動（`@smoke`）だが、`/drafts` は認証必須で本番の固定テストアカウントが無いため当面はステージングのみ。登録直後の `loggedInPage` で「下書き一覧」と「下書きはありません」が出ること、1 件保存するとカード（「編集する」「下書きを削除する」）が出て 0 件の表示が消えることで確認。固定アカウントができたら書き込みなしの `@smoke` 版を `tests/smoke/` に足す |
