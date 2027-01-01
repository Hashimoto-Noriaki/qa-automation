# Web アプリ [next-article-share-app]のテストケース台帳

Web アプリ [next-article-share-app](https://github.com/Hashimoto-Noriaki/next-article-share-app) を対象に、**テスト戦略・テストケース設計・自動化**と、**リグレッションテスト・UAT を運用する仕組み**を、外部 QA の立場で組み立てているリポジトリです。アプリのコードには依存せず、URL と画面だけを前提にテストしています。

> ## 👉 [リグレッションテストケース台帳を開く](https://claude.ai/artifact/MgNuPUxHXpuNYDJKb2Zy83)
>
> next-article-share-app のリグレッションテスト・UAT のテストケースを、チーム（QA・エンジニア・PdM・PM）で管理する台帳です。

[![リグレッションテストケース台帳（ケース一覧）](images/board-list.png)](https://claude.ai/artifact/MgNuPUxHXpuNYDJKb2Zy83)

ケースごとに、優先度（P1〜P3）とステージング / 本番それぞれの実施方法（自動・手動・対象外）を決めている。画像は撮影時点（57 件）のもので、「ステージング・本番とも自動」で絞り込んだ 23 / 57 件。2026-12-06 時点では 59 件（うちステージング・本番とも自動は 23 件）。ケースは AI でたたき台を作り、チームでレビューして採否を決める（撮影時点ではレビュー中）。

| 画面 | できること |
| --- | --- |
| ケース一覧 | 59 件のケースを領域・環境・自動 / 手動・優先度で絞り込む。ケースごとにレビュー（採用 / 要修正 / 不要） |
| 自動化マップ | 領域ごとに、ステージング / 本番それぞれの自動・手動・対象外の割合と、自動テストの実装状況を見る |
| 修正依頼・質問 | ケースへの修正依頼や仕様の質問をやり取りし、解決まで追う |
| テスト手順書 | 環境と領域を選ぶと、準備 → 各ケースの手順・期待結果 → 後片付けの手順書をケースから自動で組み立てる |
| 実施記録 | リリースごとにリグレッションテスト（優先度で対象を選ぶ）・UAT（変更した領域で選ぶ）を作り、OK / NG / 保留を記録する |

最新の内容は台帳を見る（閲覧には claude.ai へのサインインが必要）。運用ルールと、ケース ID と自動テストの対応表（registry）は [`e2e/playwright-next-article-share-app/test-management/`](e2e/playwright-next-article-share-app/test-management/README.md)。

> ## 👉 [QA Insights を開く](https://claude.ai/artifact/4NV2XhWdP6dakYPyLFTXrW)
>
> 日本と海外の QA の情報源と、月ごとに読んだ記事をまとめたページです。業界の動きを追い、読んだ記事をこのリポジトリの Issue・運用の修正につなげています。

| 画面 | できること |
| --- | --- |
| 日本 / 海外の切り替え | ページ全体を、日本か海外の情報だけにする |
| 次に読む候補 | 本文を読んでいない・確認から 6 か月たった情報源を出す |
| 種類ごとの情報源・記事の次の行動 | 情報源の種類（情報源・会社・定番の資料・個人）の数と、読んだ記事を何につなげたか（Issue・比較表・運用の修正など）のグラフ |
| 情報源の一覧・記事の一覧 | 種類・分類・次の行動で絞り込み、名前や題で探す |

正本は [`insights/industry/`](insights/industry)（情報源の一覧 `sources.md` と月ごとのまとめ）。ページのデータを作るスクリプトとページの控えは [`dashboards/`](dashboards/README.md)。

## 対象環境

| 環境 | URL | 流すテスト |
| --- | --- | --- |
| ステージング | <https://article-share-stg.vercel.app> | 全テスト（書き込みあり） |
| 本番 | 未リリース | `@smoke` のみ（書き込みなし。ログインの POST だけは例外） |
| ローカル | <http://localhost:3000> | 全テスト |

テストの実行コマンドは [`e2e/playwright-next-article-share-app`](e2e/playwright-next-article-share-app) を参照（例: `./scripts/run.sh stg`）。URL を変えるときは `environments.json` も直す（`run.sh` と書き込み許可リストはそちらを読む）。

## テストの流れ

どの段階で何を使うか。細かい決まりは各リンク先にある。

```text
リスクの評価（risk/）    影響度 × 起きやすさ → リスク優先度 R1〜R4 → 台帳の優先度 P1〜P3
  ↓
開発中                  アプリの master に push → ステージング
                        リグレッションの自動テスト（e2e/）・探索的テストの巡回（exploratory/）
  ↓
リリース前の確認（ステージング）
  機能フリーズ   → 1. リグレッション（台帳の P1・P2 の手動ケース ＋ 自動テスト）
  コードフリーズ → 2. 受け入れ（uat/）
  ブロッカーが 0 件か判定（ブロッカーの定義は未決: #75）
  ↓
確認した commit を GitHub Release → 本番
  ↓
本番の確認              @smoke（書き込みなし。ログインの POST だけは例外）
```

| 段階 | 詳しい文書 | 未決・未着手 |
| --- | --- | --- |
| リスクの評価 | [`risk/docs/impact.md`](risk/docs/impact.md)（影響度）・[`risk/docs/priority.md`](risk/docs/priority.md)（リスク優先度）・[next-article-share-app のリスク優先度の表](risk/next-article-share-app/priority-table.md) | 影響度リストの点数は AI の下書き（確定前） |
| 開発中の自動テスト | [`e2e/playwright-next-article-share-app`](e2e/playwright-next-article-share-app)・[`exploratory/`](exploratory)・[ステージングの結果のダッシュボード（Regression Result）](https://claude.ai/artifact/9NU8tDbKgK2crcvgjqz9zb) | デプロイ後の自動実行（[#58](https://github.com/Hashimoto-Noriaki/qa-automation/issues/58)） |
| リリース前の確認 | [`uat/docs/guideline.md`](uat/docs/guideline.md)（フリーズと確認の流れ）・[`uat/README.md`](uat/README.md)（next-article-share-app での読み替え）・[テストケース台帳](https://claude.ai/artifact/MgNuPUxHXpuNYDJKb2Zy83)（実施記録） | ブロッカーの定義とフリーズの運用（[#75](https://github.com/Hashimoto-Noriaki/qa-automation/issues/75)） |
| 本番の確認 | [`e2e/playwright-next-article-share-app`](e2e/playwright-next-article-share-app)（`./scripts/run.sh prod`。本番の URL はリポジトリに置かず、`PROD_URL` で渡す） | 本番の運用の設計（固定テストアカウントなど）。初回の実行（[#59](https://github.com/Hashimoto-Noriaki/qa-automation/issues/59)） |

## このリポジトリで示していること

### 1. 環境ごとのテスト戦略（どこを自動化し、どこを人が見るか）

ステージングと本番で、テストケースごとに「自動 / 手動 / 対象外」を決めています。

| | ステージング | 本番 |
| --- | --- | --- |
| 自動 | 原則すべて（UI からデータを作り、後片付けまで自動） | 書き込みをしないものだけ（表示・ログイン・アクセス制御。ログインの POST だけは例外） |
| 手動 | OAuth、パスワードリセット（実メール）、画像アップロード、見た目の確認 | 書き込みが必要なもの、OAuth、パスワードリセット |
| 対象外 | - | 入力チェック系（ステージングで担保） |

### 2. リスクにもとづく判断

- **本番では書き込みを自動化しない**: テスト記事が一般ユーザーに見える、実在するユーザーに通知が届く、テストが途中で落ちるとデータが残る、といった影響を避けるため
- **入力チェックのテストを本番で流さない**: 一見安全なテストでも、チェックが壊れていた場合は本番にデータが作られてしまうため
- **優先度を 3 段階で定義**: P1 = 壊れたらリリースできない / P2 = 主要機能 / P3 = その他。リグレッションテストの手動ケースは P1・P2 を対象にする
- **リスク優先度で順番を決める**: 故障したときの影響度と起きやすさから R1〜R4 を付け、自動化の順番・台帳の優先度の見直し・テストの穴（ケースが無い故障）の洗い出しに使う（[`risk/`](risk)）
- **手動にしたケースには理由を残す**: 「外部の認証画面が不安定」「実メールの受信が必要」など。条件がそろえば自動化できるものは、その条件も書く

### 3. テストケースの設計とチームでの運用

- 各ケースに ID・前提条件・手順・期待結果・優先度・環境ごとの自動 / 手動を持たせる
- QA・エンジニア・PdM・PM がレビュー（採用 / 要修正 / 不要）し、修正依頼や質問をケース単位でやり取りする
- リグレッションテストは優先度で、UAT は変更した領域で対象を絞り、リリースごとに結果（OK / NG / 保留）を記録する
- テスト手順書は、ケースの内容から自動で組み立てる（ケースを直せば手順書も最新になる）
- 自動テストの名前は `[ケースID] タイトル` にそろえ、テストケースとコードを対応づける
- たたき台は AI で作り、観点・優先度・採否は人がレビューして決める

### 4. 環境をまたいで使える外部 E2E テスト（Playwright）

- アプリへの依存は URL・画面の文言・`data-testid` のみ。同じテストをローカル → ステージング → 本番で使う
- 作るデータには `e2e-` を付け、テストの後で必ず削除する
- 本番で流すのは書き込みをしない `@smoke` タグのテストだけ

### 5. テスト以外で見つけた品質課題の提起

- ステージング環境が誰でもアクセスできる状態（検索エンジンへの登録、第三者の利用）になっていることに気づき、対応案をつけて Issue を起票した（[next-article-share-app#526](https://github.com/Hashimoto-Noriaki/next-article-share-app/issues/526)）
- バグとまでは言えない気づき（UX・アクセシビリティ・文言）や、テスト運用のふりかえりは [`FEEDBACK.md`](FEEDBACK.md) に集めている

### 6. 業界の情報を集め、自分の運用の改善につなげる

- 日本と海外の QA の情報源（カンファレンス・テックブログ・会社・定番の資料・個人）を 71 件選び、発信の量・最新の記事・確認した日を管理している（[`insights/industry/sources.md`](insights/industry/sources.md)）
- 読んだ記事は月ごとに要点をまとめ、「次の行動」（Issue にする・比較表に足す・運用を直す・様子を見る）まで決める。2026-12 は 36 本を読み、7 本がこのリポジトリの Issue・コメント・運用の修正につながった
- 情報源と記事は [QA Insights](https://claude.ai/artifact/4NV2XhWdP6dakYPyLFTXrW) で日本と海外に分けて見られる。確認から 6 か月たった情報源や、本文を読んでいない情報源を「次に読む候補」として出す

### 7. セキュリティテストへの取り組み（計画段階）

- API への攻撃を自動で行うツールと、LLM の入出力を評価するツールについて、QA に取り込めるかを評価する計画を立てた（[`poc/docs/`](poc/docs)）
- 対象は自分で用意したローカルの練習用アプリに限定し、既知の脆弱性リストを正解にして検出率と誤検知を採点する

## ダッシュボード

テストの結果と、リリースしてよいかの判断の材料を見る場所（[#23](https://github.com/Hashimoto-Noriaki/qa-automation/issues/23)）。claude.ai の Artifact に置いていて、閲覧には claude.ai へのサインインと共有が必要。一覧・更新の手順・データを作るスクリプトは [`dashboards/`](dashboards/README.md)。

| ダッシュボード | 見るもの | 状態 |
| --- | --- | --- |
| [Regression Result](https://claude.ai/artifact/9NU8tDbKgK2crcvgjqz9zb) | ステージングでの自動テストの結果を、台帳の優先度（P1〜P3）・リスク優先度（R1〜R4）・機能ごとに見る。P1 の NG の件数 | ✅ |
| [Staging Issues](https://claude.ai/artifact/NKigxnkTKcac5GRmw5ukDB) | ステージングで見つかったアプリの不具合（GitHub Issue の `found-in-stg` ラベル）の件数・未解決の P1・閉じるまでの時間 | ✅ |
| [QA Decision](https://claude.ai/artifact/CdLdmgKMX2qAs5bUeBhw7k) | 上の 2 つと `blocker` の Issue を合わせた、リリースの判定の案（No-Go / 判断待ち / Go） | ✅ |

## 進捗（2026-12-06 時点）

| 項目 | 状態 |
| --- | --- |
| テスト戦略・自動 / 手動の判断基準 | ✅ 決定 |
| リスクの評価 | ✅ 影響度リスト 35 行・リスク優先度の表（点数は確定前） |
| リグレッションテストケース | 59 件（ステージングで自動 51 件・本番で自動 23 件。レビュー中） |
| 自動テスト | 33 ケース実装済（ステージングで自動の 51 件のうち。ステージングで自動にした R1・R2 のケースはすべて実装済で、残り 18 件は P3。ケースが無い R1・R2 の故障（テストの穴）が 3 件あり、[リスク優先度の表](risk/next-article-share-app/priority-table.md) の 2 章に出している） |
| リグレッションテストの実施 | 自動テストをステージングに向けて手動で起動できる（GitHub Actions の `workflow_dispatch`）。リリース前の確認としての初回は未実施 |
| 本番 | 未リリース。`@smoke` 4 件（書き込みなし。ログインの POST だけは例外）。本番の固定テストアカウントが無く、`@smoke` にしたいケースの一部はステージングのみで流している |
| GitHub Actions でのデプロイ後の自動実行 | ⬜ 未着手（[#58](https://github.com/Hashimoto-Noriaki/qa-automation/issues/58)） |
| UAT（受け入れ） | 進め方を決定（[`uat/`](uat)）。ブロッカーの基準は決定、フリーズの運用は未決（[#75](https://github.com/Hashimoto-Noriaki/qa-automation/issues/75)）。自動化の仕組みは設計のみ（[`uat-automation/`](uat-automation)） |
| セキュリティツールの評価 | 計画済・実行は未着手 |

## 使っているもの

Playwright（TypeScript） / claude.ai Artifact（テストケース台帳・ダッシュボード） / Claude Code（たたき台の作成・実装の補助）

## 関連する記事

このリポジトリの背景にある考え方と、ツールを試した記録（Zenn）。

| 記事 | 内容 |
| --- | --- |
| [AI時代こそ大事な品質担保💪 QAを自動化するツールは何があるか](https://zenn.dev/norihashimo/articles/a28f2f0d893123#ai%E6%99%82%E4%BB%A3%E3%81%93%E3%81%9D%E5%93%81%E8%B3%AA%E6%8B%85%E4%BF%9D%E3%81%8C%E5%A4%A7%E4%BA%8B) | AI でコードを書く時代こそ品質担保が大事、という考えと、Web 開発向けの QA 自動化ツール（E2E・モバイル・ノーコード / AI 系・VRT・API / 負荷）、Smoke テスト、実行のタイミング |
| [非エンジニアでも使える💪 MaestroによりE2Eテストの自動化を検証してみた](https://zenn.dev/norihashimo/articles/b66e6c7da9cf6b) | YAML で書ける Maestro で E2E テストを自動化できるかの検証。導入、ログインの例、コマンドとセレクターの一覧（[`poc/line-official-maestro/`](poc/line-official-maestro) の PoC につながる） |

## 構成

| ディレクトリ | 内容 |
| --- | --- |
| [`e2e/playwright-next-article-share-app`](e2e/playwright-next-article-share-app) | next-article-share-app の外部 E2E（Playwright）。テストケースの運用ルールと registry は `test-management/` |
| [`risk/`](risk) | リスクベースドテスト。影響度と起きやすさからリスク優先度（R1〜R4）を決める。アプリごとの影響度リストとリスク優先度の表 |
| [`exploratory/`](exploratory) | 探索的テスト（ルールで巡回する層と、チャーターに沿って探索するセッションの層） |
| [`dashboards/`](dashboards) | テストの結果とリリースの判断の材料を見るダッシュボード（本体は claude.ai の Artifact）。データを作るスクリプトとページの控え |
| [`uat/`](uat) | UAT（受け入れテスト）の進め方。依頼票ごとに期待結果どおりかを確かめ、リリースしてよいか判断する |
| [`uat-automation/`](uat-automation) | UAT を自動化する仕組み（録画つきの操作者・判定の印・証跡の振り分けを持つキットと、夜間の自動実行）の設計 |
| [`insights/`](insights) | 外のサイトから品質改善に使えそうな資料を集める。QA の業界の情報（日本と海外）と、アプリが使っている技術についての資料 |
| [`FEEDBACK.md`](FEEDBACK.md) | 品質改善と UX の向上の材料。アプリへのバグ未満の気づき・使ってみた感想、導入したものの効果、テスト運用のふりかえり、AI への指摘 |
| [`bug-report.md`](bug-report.md) | 不具合の報告書の型。どのテストで見つけても同じ形で、環境・ケース ID・再現手順・証跡を書く。AI は下書きまでで、投稿は人がする |
| [`poc/`](poc) | 外部 E2E の計画書、セキュリティ系ツールの評価計画、エルメの公式 LINE を Maestro で試す PoC の計画 |
