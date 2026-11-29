# エルメの公式 LINE のテスト管理

[maestro-line-official](..) のテストケースの運用ルールと、ケース ID と自動テストの対応表（registry）。
運用ルールは [`playwright-next-article-share-app/test-management/`](../../playwright-next-article-share-app/test-management/README.md) に合わせる。違うところだけをここに書く。

## 正本

| 情報 | 正本 |
| --- | --- |
| ケースの中身（ID・タイトル・手順・期待結果・優先度） | 未定（最初のケースを書くときに決める） |
| 自動テストの対応（どのケースをどのフローで自動化したか・状態） | このディレクトリの `<機能>/TEST_CASE_ID_REGISTRY.md` |

## 領域と ID のプレフィックス（案）

issue #46 の「確かめる項目」から。最初のケースを自動化するときにディレクトリを作り、registry を置く。

| ディレクトリ | 領域 | ID のプレフィックス |
| --- | --- | --- |
| `message/` | 自動応答 | `MSG` |
| `richmenu/` | リッチメニュー | `RMN` |
| `friend/` | 友だち追加・あいさつメッセージ | `FRD` |
| `form/` | LIFF・エルメのフォーム | `FRM` |

## Playwright との違い

- 環境はテスト用の公式アカウントだけ。本番の公式アカウントには流さない
- registry の「フローファイル」列には `flows/` 配下の YAML を書く
- フロー名（`name:`）を `[ID] タイトル` にする
