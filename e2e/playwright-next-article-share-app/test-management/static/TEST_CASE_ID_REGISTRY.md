# 静的ページ（STC）

列と状態の意味は [README](../README.md#registry) を参照。

| No. | テストケース ID | 状態 | フローファイル | 自動化のメモ |
| --- | --- | --- | --- | --- |
| 1 | STC-001 | 実装済 | `tests/smoke/top.spec.ts` | `@smoke`（本番でも流す） |
| 2 | STC-002 | 実装済 | `tests/smoke/static-pages.spec.ts` | `@smoke`（本番でも流す）。ログインせずに `/guide` を開き、ステータス 200 で `/guide` に留まり、「について」で終わる h1（2026-12-08 のステージングでは「テックブログ共有アプリ について」）が出ることで確認。アプリ名が変わっても落ちないよう、見出しは末尾だけを見る |
| 3 | STC-003 | 実装済 | `tests/regression/tutorial.spec.ts` | 台帳では本番も自動（`@smoke`）だが、`/tutorial` は認証必須（未ログインでは `/login?callbackUrl=…` へリダイレクト）で本番の固定テストアカウントが無いため、当面はステージングのみ。`loggedInPage` で開き、ステータス 200 で `/tutorial` に留まり、「使い方ガイド」で終わる h1 と、「Step N.」で始まる h2 が 4 つ出ることで確認（見出しの絵文字は見ない）。固定アカウントができたら書き込みなしの `@smoke` 版を `tests/smoke/` に足す |
| 4 | STC-004 | 実装済 | `tests/smoke/static-pages.spec.ts` | `@smoke`（本番でも流す）。ログインせずに `/api-docs` を開き、ステータス 200 で `/api-docs` に留まり、「 API 」を含む h1（2026-12-08 のステージングでは「テックブログ共有アプリ API 1.0.0 OAS 3.0」）と、分類の見出し「Articles」「Auth」が出ることで確認。OpenAPI の画面はブラウザ側で組み立てるため、分類の見出しで仕様が読み込めたことを見る。個々の API の中身は見ない |
