# UAT（受け入れテスト）

リリースに入る依頼票（チケット）ごとに、期待結果どおりに変わったかを確かめ、リリースしてよいかを判断するための置き場。
方針は [docs/guideline.md](docs/guideline.md)（特定のアプリに依存しない）。キット（`_kit/`）は未着手。

UAT は単独の工程にせず、ステージングでの「リリース前の確認」の中で、リグレッション（`e2e/`・`exploratory/`）の後に行う（ガイドライン 2 章）。

## next-article-share-app での読み替え

| ガイドラインの前提 | このアプリでは |
|---|---|
| 依頼票（チケット） | アプリのリポジトリの GitHub Issue（例: [#527](https://github.com/Hashimoto-Noriaki/next-article-share-app/issues/527)） |
| テスト環境 / 本番 | ステージング（`https://article-share-stg.vercel.app`） / 本番（URL は未共有） |
| main へのマージでテスト環境に出る | `master` への push でステージングにデプロイ（`deploy-staging.yml`） |
| 本番に出た合図 | GitHub Release の公開（`deploy-prod.yml`）。リリースは確認した commit を指定する（`gh release create <タグ> --target <commit>`） |
| 本番で操作してよい組織・管理画面 | どちらも無い。代わりに接続先のホストを許可リストで決める |
| 準備は API で作る | 外から叩ける API はほぼ無い（更新は Server Actions）。画面で作り、依頼票ごとに 1 回作って使い回す |
| 本番での書き込み | しない（`AGENTS.md` の「本番に向けて書き込み系テストを流さない」）。書き込みが要る TC は本番では「実行不能」にし、根拠にこの決まりを書く |
| 機能の ON/OFF | 今は無い |

## 未決

- TC をどこに書くか（アプリの Issue に TC の節を足すか、このリポジトリの `<日付>/<Issue>/README.md` だけにするか）
- 証跡（動画・画像）の共有先（当面はローカルだけ）
