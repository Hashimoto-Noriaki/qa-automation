# 記事（ART）

列と状態の意味は [README](../README.md#registry) を参照。

| No. | テストケース ID | 状態 | フローファイル | 自動化のメモ |
| --- | --- | --- | --- | --- |
| 1 | ART-001 | 実装済 | `tests/regression/article-list.spec.ts` | 台帳では本番も自動（`@smoke`）だが、本番の固定テストアカウントが無いため当面はステージングのみ。記事は作らない。公開記事の有無は環境で変わる（ステージングは 0 件のことがある）ため、記事カード（`<article>`）か「まだ記事がありません」のどちらかが出ることで確認。作った記事が一覧に出ることは ART-003 で確認する。固定アカウントができたら `@smoke` 版を `tests/smoke/` に足す |
| 2 | ART-002 | 実装済 | `tests/regression/article-crud.spec.ts` | 台帳では本番も自動（`@smoke`、固定記事を開く）だが、本番の固定テストアカウント・固定記事が無いため当面はステージングのみ。`loggedInPage` で記事を作り、一覧から開いてタイトル・本文・「投稿者: 名前」が出ることで確認。固定記事ができたら `@smoke` 版を `tests/smoke/` に足す |
| 3 | ART-003 | 実装済 | `tests/regression/article-crud.spec.ts` | 本番は手動。台帳の期待結果は「詳細に遷移」だが、ステージングでは投稿後に一覧（`/articles`）へ遷移するため、実際の挙動に合わせた。一覧にカードが出ること、開くと詳細にタイトル・本文が出ることで確認 |
| 4 | ART-005 | 実装済 | `tests/regression/article-crud.spec.ts` | 本番は手動。詳細の「編集」からタイトルを変えて保存し、詳細に変更後のタイトルが出て、変更前のタイトルが消えることで確認 |
| 5 | ART-006 | 実装済 | `tests/regression/article-crud.spec.ts` | 本番は手動。確認ダイアログ（「本当に削除しますか？」）で削除し、一覧からカードが消えること、詳細 URL が 404 になることで確認 |
| 6 | ART-004 | 実装済 | `tests/regression/article-validation.spec.ts` | 本番は対象外。タグ・本文は入れてタイトルだけ空で送信し、「タイトルを入力してください」が出て `/articles/new` に留まることで確認。「投稿されない」は一覧にタイトルが空の記事カードが無いことで確認（チェックが壊れて投稿されても `testUser` の退会で消える） |
| 7 | ART-007 | 実装済 | `tests/regression/article-permission.spec.ts` | 台帳では本番も自動（`@smoke`、固定記事）だが、固定アカウント・固定記事が無いため当面はステージングのみ。他人役の使い捨てユーザーを別コンテキストで登録して記事を作り（`cleanupAlso` で後片付け）、`loggedInPage` から開いて編集リンク・削除ボタンが無いことで確認 |
| 8 | ART-008 | 実装済 | `tests/regression/article-permission.spec.ts` | ART-007 と同じく当面はステージングのみ。他人役の使い捨てユーザーの記事の `/articles/{id}/edit` を `loggedInPage` で開き、ステータス 404・「This page could not be found.」が出ること、編集フォームが無いこと、HTML（RSC のペイロードを含む）に記事のタイトルが無いことで確認。自動化した時点では他人の記事の内容入りで編集画面が表示され、「保存しても記事が変わらない」ことで確認していた（[next-article-share-app#527](https://github.com/Hashimoto-Noriaki/next-article-share-app/issues/527)）。app#535 で直り、2026-12-13 にステージングで passed。保存がサーバー側で止まることは、外から試せなくなったため見ていない |
| 9 | ART-009 | 実装済 | `tests/regression/article-not-found.spec.ts` | 台帳では本番も自動（`@smoke`）だが、記事詳細は認証必須で固定アカウントが無いため当面はステージングのみ。`loggedInPage` で `/articles/e2e-not-found` を開き、ステータス 404 と「This page could not be found.」で確認 |
| 10 | ART-012 | 実装済 | `tests/regression/article-xss.spec.ts` | 本番は対象外。`loggedInPage` で本文に script・img の onerror・svg の onload を入れた記事を投稿し、詳細を開く。各タグはコンソールに実行ごとにユニークな目印を出すようにしておき、投稿から詳細の表示までに目印が出ないこと（ダイアログも出ないこと）、本文に目印入りの script 要素やイベント属性が無いことで確認。Next.js のデータ埋め込み（`self.__next_f.push`）にはエスケープされた本文が入るため数えない。代表的なタグだけを見ており、XSS がまったく無いことの証明ではない（Markdown のリンクの `javascript:` なども見ていない） |
| 11 | ART-011 | 対象外 | - | 台帳で stg・本番とも手動。画像アップロードは Cloudinary に実ファイルが送られるため、外部 E2E の対象外（AGENTS.md）。ステージング用の Cloudinary を分けたら自動化を考え直す |
| 12 | ART-010 | 対象外 | - | 台帳で stg・本番とも手動。表示崩れの良し悪しは人が判断する。ビジュアルリグレッション（スクリーンショット比較、app#491）を入れたら一部の自動化を考え直す |
