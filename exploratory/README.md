# 探索的テスト（exploratory）

ケースごとの自動テスト（`e2e/`）では拾えない、「想定していなかった壊れ方」を探すための置き場。
方針は [docs/guideline.md](docs/guideline.md)（特定のアプリに依存しない）。

## 2 つの層

| 層 | やり方 | 結果の使い方 | 置き場 |
|---|---|---|---|
| 1. 巡回 | 決まったルールで画面を開き、押せるものを押す。AI は使わない | 前回（ベースライン）と比べる。高の検知があれば失敗 | `<アプリ>/src/`, `tests/` |
| 2. 探索セッション | チャーターに沿って AI か人がブラウザを操作する | 探索ノートと不具合候補を人が読む。ベースラインには使わない | `<アプリ>/charters/`, `sessions/` |

どちらも同じ安全装置（`<アプリ>/src/guard.ts`）を通す。2 層目は書式だけあり、AI が操作する仕組みは未着手。

どちらの層でも、見つけた不具合はリポジトリのルートの [`bug-report.md`](../bug-report.md) の型で書く（題名は `【探索】`）。

## アプリ

| ディレクトリ | 対象 |
|---|---|
| [next-article-share-app](next-article-share-app/) | [next-article-share-app](https://github.com/Hashimoto-Noriaki/next-article-share-app)（`e2e/playwright-next-article-share-app` と同じアプリ） |

アプリを足すときは、`<アプリ>/` に独立した Playwright プロジェクトを作り、上の表に行を足す。
