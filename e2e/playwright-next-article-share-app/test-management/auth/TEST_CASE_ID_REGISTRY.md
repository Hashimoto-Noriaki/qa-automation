# 認証（AUTH）

列と状態の意味は [README](../README.md#registry) を参照。

| No. | テストケース ID | 状態 | フローファイル | 自動化のメモ |
| --- | --- | --- | --- | --- |
| 1 | AUTH-001 | 実装済 | `tests/smoke/auth.spec.ts` | `@smoke`（本番でも流す） |
| 2 | AUTH-002 | 実装済 | `tests/smoke/auth.spec.ts` | `@smoke`（本番でも流す） |
| 3 | AUTH-003 | 実装済 | `tests/smoke/auth.spec.ts` | `@smoke`（本番でも流す） |
| 4 | AUTH-004 | 実装済 | `tests/regression/signup.spec.ts` | 本番は手動（実ユーザーが作られるため）。`testUser` で登録し、後片付けで退会。「ログイン状態」は認証必須の `/articles` に遷移してログアウトボタンが出ること、再読み込み後も保たれることで確認 |
| 5 | AUTH-005 | 実装済 | `tests/regression/signup-validation.spec.ts` | 本番は対象外。テストは 2 本（空欄・パスワードの文字数 / メール形式）。チェックが壊れて登録された場合に備え、送る認証情報を `cleanupAlso` で後片付けの対象にする。メール形式は UI から片付けられないため、テスト全体で同じオリジンへの POST を遮断して確認（ブラウザ標準のチェックを `validity` と `noValidate` で確認） |
| 6 | AUTH-006 | 実装済 | `tests/regression/signup-validation.spec.ts` | 本番は対象外。`loggedInPage` で登録 → ログアウトし、同じメール・別のパスワードで送信（`cleanupAlso` で後片付け）。「登録されない」は送ったパスワードでログインできないことで確認 |
| 7 | AUTH-013 | 実装済 | `tests/regression/password-reset.spec.ts` | 本番は対象外。未登録のアドレスなのでメールは送られず、fixture も使わない |
| 8 | AUTH-007 | 実装済 | `tests/regression/login.spec.ts` | 台帳では本番も自動（`@smoke`）だが、本番の固定テストアカウントが無いため当面はステージングのみ。`loggedInPage` で登録 → ログアウト → ログインし直し、`/articles` に遷移してログアウトボタンが出ることで確認。固定アカウントができたら `@smoke` 版を `tests/smoke/` に足す |
| 9 | AUTH-008 | 実装済 | `tests/regression/logout.spec.ts` | 台帳では本番も自動（`@smoke`）だが、本番の固定テストアカウントが無いため当面はステージングのみ。`loggedInPage` で登録し、`/articles` のヘッダーからログアウト。`/login` に遷移してログアウトボタンが消えること、再度 `/articles` を開くと `/login` へリダイレクトされることで確認。固定アカウントができたら `@smoke` 版を `tests/smoke/` に足す |
| 10 | AUTH-009 | 実装済 | `tests/regression/logged-in-redirect.spec.ts` | 台帳では本番も自動（`@smoke`）だが、本番の固定テストアカウントが無いため当面はステージングのみ。台帳の期待結果は「遷移先は仕様を確認」のため、ステージングの実際の挙動（`/login`・`/signup` とも `/articles` へリダイレクト）に合わせた。`loggedInPage` で登録し、両方を開いて `/articles` に遷移しフォームが出ないことで確認。固定アカウントができたら `@smoke` 版を `tests/smoke/` に足す |
