# UAT（受け入れテスト）

リリースに入る依頼票（チケット）ごとに、期待結果どおりに変わったかを確かめ、リリースしてよいかを判断するための置き場。
方針は [docs/guideline.md](docs/guideline.md)（特定のアプリに依存しない）。自動化の仕組み（キット・夜間の自動実行）の設計は [uat-automation/](../uat-automation)（キットは未着手）。

UAT は単独の工程にせず、ステージングでの「リリース前の確認」の中で、リグレッション（`e2e/`・`exploratory/`）の後に行う（ガイドライン 2 章）。

次にどんな UAT が来るかを過去の履歴から予測し、準備に使う（#13）。考え方は [docs/forecast.md](docs/forecast.md)、next-article-share-app の予測は [next-article-share-app/forecast.md](next-article-share-app/forecast.md)。予測は候補で、判定には使わない。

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
| ブロッカーの印 | アプリのリポジトリの `blocker` ラベル。ステージングで見つけた不具合には `found-in-stg` も付ける |
| 不具合の報告の書き方 | [`bug-report.md`](../bug-report.md) の型で書く（題名は `【UAT】`。リグレッションで見つけたものは `【RT】`） |
| 台帳の優先度・影響度の SV・リスク優先度 | 台帳（[test-management/README.md](../e2e/playwright-next-article-share-app/test-management/README.md) の Artifact）、[影響度リスト](../risk/next-article-share-app/impact-list.tsv)、[リスク優先度の表](../risk/next-article-share-app/priority-table.md) |
| ブロッカーを判定する人 | 一人で開発しているので、判定の案も確定も開発者本人。案と確定は分けて記録する |

### ブロッカー（next-article-share-app）

基準はガイドライン 2 章「ブロッカー」のとおり。このアプリで SV0 に当たる事象は、[リスク優先度の表](../risk/next-article-share-app/priority-table.md) 1 章で総合ランクが SV0 の行（2026-12-13 時点で 13 行。すべて R1）。主なもの:

- 権限のすり抜け・情報漏えい: 他人の記事・コメントを編集・削除できる、下書き・他人宛ての通知・本人だけに見せる情報（メールアドレスなど）が見える、未ログインで認証必須の画面や操作が通る、記事本文がスクリプトとして動く、本人以外がパスワードを変えられる、画像のアップロード API で決められた場所以外に保存できる
- 停止: メールアドレスとパスワードでログインできない、サービス全体が応答しない
- 最も重要な機能の全面停止: 記事詳細が表示されない（記事を読むことを最も重要な機能とする。2026-12-01 に決定）
- 復元できないデータの消失: 退会で他の利用者のデータが消える

表に無い事象でも、ガイドラインの SV0 の事象に当たればブロッカーにし、影響度リストに行を足す候補に挙げる。

判定したら:

1. アプリの Issue に `blocker` ラベルを付ける（ステージングで見つけたものは `found-in-stg` も）。要判断のものは、止めると決めたときだけ付ける
2. 判定と理由を Issue のコメントに書く（要判断のものは、止めない判断も書く）
3. 修正の PR の本文に `Closes #<番号>` を書く（直した PR をダッシュボードで追えるようにする）

未解決のブロッカーは `gh issue list -R Hashimoto-Noriaki/next-article-share-app --label blocker --state open` で数える。[Staging Issues](https://claude.ai/artifact/NKigxnkTKcac5GRmw5ukDB) のデータにも `blocker` として出る。

## 未決

- TC をどこに書くか（アプリの Issue に TC の節を足すか、このリポジトリの `<日付>/<Issue>/README.md` だけにするか）
- 証跡（動画・画像）の共有先（当面はローカルだけ）
