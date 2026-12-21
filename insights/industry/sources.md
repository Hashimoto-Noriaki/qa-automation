# 情報源（QA の業界）

日本と海外の両方を見る。最初は AI の下書き。集めるときに開いて確かめ、「確認」列を埋める（`YYYY-MM-DD` / `URL 変更` / `更新が止まっている`）。

- 頻度: `毎月` は月ごとのまとめのたびに見る。`開催時` はカンファレンスの開催・資料の公開に合わせて見る
- 状態: `使う` / `休止`（見なくなったら行を残して休止にする）

## 日本

| 情報源 | URL | 種類 | 頻度 | なぜ見るか | 状態 | 確認 |
| --- | --- | --- | --- | --- | --- | --- |
| JaSST（ソフトウェアテストシンポジウム） | <https://jasst.jp/> | カンファレンス | 開催時 | 国内最大のテストのカンファレンス。各地の開催の資料・発表 | 使う | 2026-12-20 |
| JSTQB | <https://jstqb.jp/> | 資格・標準 | 開催時 | シラバス・用語集の改訂 | 使う | 未確認 |
| SQiP（ソフトウェア品質シンポジウム） | <https://www.juse.jp/sqip/> | カンファレンス | 開催時 | 品質保証・品質管理の発表 | 使う | 未確認 |
| WACATE | <https://wacate.jp/> | カンファレンス | 開催時 | 若手のテストエンジニアのワークショップ | 使う | 未確認 |
| Zenn（トピック: テスト・QA・E2E） | <https://zenn.dev/topics/qa> | 技術記事 | 毎月 | 国内の実践の記事。Playwright・テスト自動化の事例 | 使う | 未確認 |
| Qiita（タグ: QA・テスト自動化） | <https://qiita.com/tags/qa> | 技術記事 | 毎月 | 同上 | 使う | 未確認 |
| connpass（QA・テストの勉強会） | <https://connpass.com/> | 勉強会 | 毎月 | 勉強会の予定と資料 | 使う | 未確認 |
| Hello Quality World!（ベリサーブ） | <https://www.veriserve.co.jp/helloqualityworld/> | 技術記事 | 毎月 | テストの専門会社のメディア。国内外の QA の動向・インタビュー | 使う | 2026-12-20 |
| Autify のブログ | <https://blog.autify.com/ja> | ツール | 毎月 | AI のテスト自動化ツールの動き（#71） | 使う | 未確認 |
| MagicPod のブログ | <https://magicpod.com/blog/> | ツール | 毎月 | AI のテスト自動化ツールの動き（#70） | 使う | 未確認 |

## 日本の会社の QA チーム

事業会社の QA チームが自分たちのやり方を書いたもの（#112）。2026-12-21 に、各社のテックブログの QA のカテゴリー・タグのページを開いて、2026 年の記事の数と最新の記事を数えた（はてなブログはカテゴリーのページの 1 ページ目だけを数えたので、「次のページあり」の会社は実際にはもっと多い）。カテゴリーが無い会社は、検索で見つかった記事・登壇資料で判断した。

- 発信の量: `多い`（2026 年に 5 件以上）/ `ある`（2026 年に 1〜4 件、または登壇資料が中心）/ `少ない`（2026 年の記事を確認できず、古い記事・資料だけ）/ `見当たらない`
- 会社の名前は出典として書くだけで、良い・悪いの評価はしない

| 会社 | 主な発信先 | 発信の量 | 2026 年の QA の記事（1 ページ目） | 最新の記事 | 確認 |
| --- | --- | --- | --- | --- | --- |
| SmartHR | <https://tech.smarthr.jp/archive/category/QA> ・ Speaker Deck（品質保証本部） | 多い | 25 件（次のページあり） | 2026-12-18 担当プロダクトを持たない QA エンジニア（レバレッジ推進ユニット） | 2026-12-21 |
| サイボウズ | <https://blog.cybozu.io/archive/category/QA> ・ <https://speakerdeck.com/cybozuinsideout> | 多い | 24 件（次のページあり） | 2026-08-03（JaSST'26 Tohoku の参加レポートなど） | 2026-12-21 |
| freee | <https://developers.freee.co.jp/archive/category/QA> | 多い | 12 件（次のページあり） | 2026-12-17 コードレビューの Skills を作った話 | 2026-12-21 |
| Sansan | <https://buildersbox.corp-sansan.com/archive/category/QA> | 多い | 10 件 | 2026-10-19 Every Test Case Needs a Test Level | 2026-12-21 |
| 食べログ（カカクコム） | <https://tech-blog.tabelog.com/archive/category/QA> | 多い | 7 件 | 2026-12-20 差分比較で店名検索の副作用を確かめる | 2026-12-21 |
| カケハシ | <https://kakehashi-dev.hatenablog.com/archive/category/QA> | 多い | 6 件 | 2026-12-09 延べ 3 億の状態をモデル検査で検証した記録 | 2026-12-21 |
| エムスリー | <https://www.m3tech.blog/archive/category/QA> | 多い | 5 件（次のページあり） | 2026-12-18 エージェント型 E2E テストフレームワーク "e2e" のプロトタイプ開発での使い方 | 2026-12-21 |
| メルカリ | <https://engineering.mercari.com/blog/tag/qa/> ・ Speaker Deck | ある | 4 件 | 2026-11-19（Merpay Tech Talk「QA は AI でどう進化する？」など） | 2026-12-21 |
| サイバーエージェント | <https://developers.cyberagent.co.jp/blog/archives/tag/qa/> | ある | 4 件ほど（日付で数えた） | 2026-09-28 | 2026-12-21 |
| LayerX | <https://tech.layerx.co.jp/> （QA のカテゴリーは無い）・ Speaker Deck（バクラクの QA） | ある | JaSST'26 Niigata の登壇・参加の記事 2 件（2026-09・10） | 2026-10-02 JaSST'26 Niigata の参加レポート | 2026-12-21 |
| MIXI | <https://zenn.dev/mixi> ・ <https://speakerdeck.com/mixi_engineers> | ある | Zenn の直近 50 件のうち QA・テストは 2 件 | 2026-01-23 人用のテストケースも実行できるテスト実行エージェント | 2026-12-21 |
| 10X | <https://product.10x.co.jp/archive/category/QA> ・ Speaker Deck | ある | 1 件 | 2026-01-25 10X が求める QA エンジニア像 | 2026-12-21 |
| LIFULL | <https://www.lifull.blog/archive/category/QA> | ある | 1 件 | 2026-03-27 JaSST '26 Tokyo の参加レポート | 2026-12-21 |
| LINEヤフー | <https://techblog.lycorp.co.jp/ja> （QA のタグは見つからず）・ <https://speakerdeck.com/lycorptech_jp> | 少ない | ブログでは確認できず。登壇資料（開発の工程と QA の関わり方）はある | - | 2026-12-21 |
| DeNA | <https://engineering.dena.com/blog/> ・ <https://speakerdeck.com/dena_tech> | 少ない | 確認できず。登壇資料（DeNA TechCon 2022・QA Night #4）はある | - | 2026-12-21 |
| ZOZO | <https://techblog.zozo.com/> （QA のカテゴリーは無い） | 少ない | 確認できず（WEAR のフロントエンドのテストの構成の記事はある） | - | 2026-12-21 |
| マネーフォワード | <https://moneyforward-dev.jp/> （QA のカテゴリーは無い） | 見当たらない | 確認できず。見つかったのは求人だけ | - | 2026-12-21 |

参考（事業会社の QA チームではなく、テストの専門会社）:

| 会社 | 主な発信先 | メモ | 確認 |
| --- | --- | --- | --- |
| SHIFT | <https://speakerdeck.com/shift_evolve> （SHIFT EVOLVE。登壇資料 203 本、2026-12 も毎週のように更新）・ヒンシツ大学（有料の講座）・プレスリリース・ SHIFT ASIA Dev Blog（ベトナムの拠点） | 公式の技術ブログ・Zenn・Qiita の組織は見つからなかった。発信は Speaker Deck が中心。2026 年は JaSST の Tokyo（生成 AI で欠陥を ODC 分析）・Tohoku（AI のテスト設計エージェント）・Kansai・Hokkaido に登壇。サービスは AI テストエージェント（2026-02）・ゲームのテストの AI エージェント（2026-12-03）など。ベリサーブと同じく、テストの専門会社として扱う | 2026-12-21（Speaker Deck は開いて確認、ほかは検索のみ） |
| ポールトゥウィン | プレスリリース | JaSST'26 Tokyo で 2 セッション登壇 | 2026-12-21（検索のみ） |

## 海外

| 情報源 | URL | 種類 | 頻度 | なぜ見るか | 状態 | 確認 |
| --- | --- | --- | --- | --- | --- | --- |
| Playwright のリリース | <https://github.com/microsoft/playwright/releases> | ツール | 毎月 | e2e・exploratory で使っている。破壊的な変更・新機能 | 使う | 2026-12-20 |
| Maestro のリリース | <https://github.com/mobile-dev-inc/maestro/blob/main/CHANGELOG.md> | ツール | 毎月 | 公式 LINE の PoC（#46）で使う。GitHub のリリースの本文は CHANGELOG へのリンクだけなので CHANGELOG を見る | 使う | 2026-12-20 |
| Software Testing Weekly | <https://softwaretestingweekly.com/> | ニュースレター | 毎月 | 週ごとのテストの記事のまとめ | 使う | 未確認 |
| Ministry of Testing | <https://www.ministryoftesting.com/> | コミュニティ | 毎月 | テストのコミュニティの記事・イベント | 使う | 未確認 |
| Thoughtworks Technology Radar | <https://www.thoughtworks.com/radar> | 技術動向 | 開催時 | 年 2 回。テストの手法・ツールの評価 | 使う | 2026-12-20 |
| ISTQB | <https://istqb.org/> | 資格・標準 | 開催時 | シラバスの改訂（JSTQB の元） | 使う | 2026-12-20 |
| EuroSTAR | <https://conference.eurostarsoftwaretesting.com/> | カンファレンス | 開催時 | 欧州のテストのカンファレンス | 使う | 未確認 |
| Test Guild | <https://testguild.com/> | ポッドキャスト・記事 | 毎月 | テスト自動化・AI × テストのインタビュー | 使う | 未確認 |
