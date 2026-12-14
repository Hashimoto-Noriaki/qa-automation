# uat-automation

UAT（受け入れテスト）を、ブラウザ自動化と AI で回すための仕組みの設計。

- 設計（アプリに依存しない）: [docs/design.md](docs/design.md)
- UAT の進め方そのもの（工程・判定の区分・証跡・報告）: [uat/docs/guideline.md](../uat/docs/guideline.md)。next-article-share-app での読み替えは [uat/README.md](../uat/README.md)
- ここに置くのは**仕組み**（キット・流す入口・夜間の自動実行）。進め方の決まりは `uat/` に書き、ここには二重に書かない

## 状態

まだ UAT を流していないので、設計だけを置いている。キット（`uat-automation/<アプリ>/`）は未着手。

最初の依頼（候補は app [#527](https://github.com/Hashimoto-Noriaki/next-article-share-app/issues/527)）を手で流すときに、design.md 10 章の段階 1（1 件を手で最後まで流せるキット：操作者・判定の印・判定案・証跡の振り分け）から作る。
