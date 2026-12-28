# 情報源（QA の業界）

日本と海外の両方を見る。最初は AI の下書き。集めるときに開いて確かめ、「確認」列を埋める（`YYYY-MM-DD` / `URL 変更` / `更新が止まっている`）。

- 頻度: `毎月` は月ごとのまとめのたびに見る。`開催時` はカンファレンスの開催・資料の公開に合わせて見る
- 状態: `使う` / `休止`（見なくなったら行を残して休止にする）

## 日本

| 情報源 | URL | 種類 | 頻度 | なぜ見るか | 状態 | 確認 |
| --- | --- | --- | --- | --- | --- | --- |
| JaSST（ソフトウェアテストシンポジウム） | <https://jasst.jp/> | カンファレンス | 開催時 | 国内最大のテストのカンファレンス。各地の開催の資料・発表 | 使う | 2026-12-20 |
| JSTQB | <https://jstqb.jp/> （お知らせは <https://www.jstqb.jp/news>） | 資格・標準 | 開催時 | シラバス・用語集の改訂 | 使う | 2026-12-28 |
| SQiP（ソフトウェア品質シンポジウム） | <https://www.juse.jp/sqip/symposium/> | カンファレンス | 開催時 | 品質保証・品質管理の発表 | 使う | 2026-12-28（URL 変更） |
| WACATE | <https://wacate.jp/> | カンファレンス | 開催時 | 若手のテストエンジニアのワークショップ | 使う | 2026-12-28 |
| Zenn（トピック: テスト・QA・E2E） | <https://zenn.dev/topics/qa> ・ <https://zenn.dev/topics/e2e> | 技術記事 | 毎月 | 国内の実践の記事。Playwright・テスト自動化の事例 | 使う | 2026-12-28 |
| Qiita（タグ: QA・テスト自動化） | <https://qiita.com/tags/qa> ・ <https://qiita.com/tags/テスト自動化> | 技術記事 | 毎月 | 同上 | 使う | 2026-12-28 |
| connpass（QA・テストの勉強会） | <https://connpass.com/search/?q=テスト> （期間は `start_from`・`start_to` で絞る） | 勉強会 | 毎月 | 勉強会の予定と資料 | 使う | 2026-12-28 |
| Hello Quality World!（ベリサーブ） | <https://www.veriserve.co.jp/helloqualityworld/> | 技術記事 | 毎月 | テストの専門会社のメディア。国内外の QA の動向・インタビュー | 使う | 2026-12-20 |
| Autify のブログ | <https://blog.autify.jp/> | ツール | 毎月 | AI のテスト自動化ツールの動き（#71） | 使う | 2026-12-28（URL 変更） |
| MagicPod のブログ | <https://magicpod.com/blog/> | ツール | 毎月 | AI のテスト自動化ツールの動き（#70） | 使う | 2026-12-28 |

2026-12-28 に確かめたこと（#138）:

- JSTQB: 最新のお知らせは 2026-11-26（Advanced Level テストアナリスト Version 4.0.J01 の試験を 2027-02-24 まで期間限定で開始）。2026 年は CT-GenAI・CTAL-TAE V2.0 などのシラバスの日本語版を出し、JSTQB カンファレンス in 2026 Autumn を 2026-10-16 にオンラインで開いた。2027 年のカンファレンスの告知はまだ無い
- SQiP: 元の URL（`/sqip/`）は 404。日科技連のトップのリンクから `/sqip/symposium/` に移っていた。ソフトウェア品質シンポジウム 2027 のサイトを公開済み（お知らせの日付は「2027/12/3」と出ていて、2026/12/3 の誤記とみられる）。2026 の発表はオンデマンドで販売している
- WACATE: 2026 夏（6/27〜28）と 2026 冬（12/19〜20、幕張）を開いた。冬は申し込みを締め切った後のお知らせ（12/8）が最新で、開催の報告はまだ出ていない
- Zenn: `topics/qa` は 750 記事、`topics/e2e` は 464 記事。一覧は画面で描く作りで、ページの取得では記事の題・日付を取れない。新着はブラウザで見る
- Qiita: `tags/qa` は 1,067 件、`tags/テスト自動化` は 1,112 件。どちらも 2026-12 の記事がある（例: Claude Code の skill でテストケースの作成を自動化した、2026-12-20）。タグのページは「いいね」の順で、日付の順ではない
- connpass: 自動の取得では空の応答（202）になったが、`curl` では開けた。`テスト` で 2026-12-28〜2027-02-28 を検索すると 59 件で、テスト設計のワークショップ・テストエンジニアの AI の使い方・AI 時代の品質保証などがある（テスト以外の勉強会も混ざる）
- Autify: `blog.autify.com/ja` は 2 回の転送（301）で `blog.autify.jp` に移っていた。最新は 2026-12-21（AI でテストケースを作るときの 4 ステップ）で、2026 年の記事は 1 ページ目に約 12 件、ほぼ AI × テストの話題
- MagicPod: 最新は 2026-12-08（クラウドの実機でのテストの自動化）。1 ページ目の 12 件はすべて 2026 年で、MagicPod MCP と AI エージェントでテストを作る・CI の失敗を調べる記事が多い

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

## 日本の定番の資料

テストの考え方の定番として、日本でよく参照される公開の資料（#138）。列は海外の「定番の技術記事」と同じ。古くても今も参照されているものを入れ、頻度は決めない。2026-12-28 に 1 件ずつ開いて、題・著者・公開日を確かめた。

- 公開日は資料に書かれている日。版を重ねているものは最新の版も書く
- 有料の本・講座は入れない（書名と、公開されている紹介・目次の範囲で触れる）

| 記事 | 著者 | URL | 公開 | テーマ | このリポジトリでの使いどころ | 確認 |
| --- | --- | --- | --- | --- | --- | --- |
| テスト自動化の8原則 | テスト自動化研究会 | <https://sites.google.com/site/testautomationresearch/test_automation_principle> | 2016-04 | 手動のテストは無くならない、自動テストは書いたことしか確かめない、新しい種類の不具合はめったに見つけない、保守と結果の分析が新しい仕事になる、など 8 つ | e2e と探索的テストを両方持つ理由。原則 8（結果の分析）は #58 の失敗の分類 | 2026-12-28 |
| 質とスピード | 和田卓人（t_wada） | <https://speakerdeck.com/twada/quality-and-speed> | 2019-10-31（最新の版は 2023-06-22 の AWS Dev Day 2023 Tokyo 特別編） | 品質と速さは引き換えにならない。内部の品質（保守のしやすさ・テストのしやすさ）を下げると後で遅くなる | リファクタリングを後回しにする判断（#141）、機能フリーズ・コードフリーズの説明 | 2026-12-28 |
| AIプロダクト品質保証ガイドライン | QA4AI コンソーシアム | <https://www.qa4ai.jp/> （PDF は同ページから） | 2019-06 初版（最新は 2025-04-10 の 2025.04 版） | AI のプロダクトの品質保証の枠組み。2025.04 版で、コンテンツ生成系・大規模言語モデル・対話型生成 AI の章を更新した | promptfoo の PoC（LLM の入出力の評価）の観点。AI に任せる範囲を書くとき（#60） | 2026-12-28 |
| Foundation Level シラバス 日本語版 | JSTQB（原典 ISTQB） | <https://jstqb.jp/dl/JSTQB-SyllabusFoundation_VersionV40.J02.pdf> | 2023-04-12（原典 V4.0。日本語版は Version 2023V4.0.J02） | テストの用語と基本（テストレベル・テストタイプ・テスト技法・テストの管理） | 台帳・ガイドラインの言葉をそろえるときの正本。JSTQB のシラバスのページの FL の PDF は 2026-02 に差し替わっていて版の表示が無いので、版を引くときは確かめる | 2026-12-28 |
| テスト設計チュートリアル（ちびこん編 '23） | 井芹洋輝（goyoki） | <https://speakerdeck.com/goyoki/test-design-tutorial> | 2023-05-24 | テスト設計コンテストの U-30 の題材で、テストの要求の分析 → 方針 → テストアーキテクチャ → 条件の分析 → ケースの設計、の流れ。網羅の基準はリスクで選ぶ。付録に探索的テストの設計 | 台帳のケースを作るときの流れ。`risk/` のリスク優先度で確かめる深さを変える考え方 | 2026-12-28 |
| Session Based Test Management による探索的テストの実践 | IPA SEC（事例提供 NTT データ 熊川一平） | <https://www.ipa.go.jp/archive/files/000064281.pdf> | 2018-02（先進的な設計・検証技術の適用事例報告書 2017 年度版） | 受託開発で探索的テストを管理するため、30 分〜2 時間のセッションとチャーターを兼ねたシートで進捗を数えた。施策を入れたプロジェクトで時間あたりの不具合の数が上がった | 探索的テストの 2 層目（`exploratory/` の `charters/`・`sessions/`）の時間枠と進捗の数え方 | 2026-12-28 |
| 探索的テストをするために、チャーターを作ろう | 岡内裕希（チームスピリット） | <https://www.jasst.jp/symposium/jasst23kansai/pdf/S4-2.pdf> | 2023-06-24（JaSST'23 Kansai） | 経験が無くても探索的テストができるように、不具合の分析でプロセスの弱点を探し、テスト観点を作って選び、それをチャーターにした | 同上。チャーターの作り方（テスト観点から作る） | 2026-12-28 |

入れなかったもの（2026-12-28 に確認）:

| 記事 | 見たところ | 理由 |
| --- | --- | --- |
| Test.pdf（川口恭伸） | <https://speakerdeck.com/kawaguti/test> | 2020-07-29 の探索的テスト・セッションベースのテストの資料だが、題が無く、どの場での発表かも分からない。定番として参照されている根拠が見つからなかった |
| ゆもつよメソッド（湯本剛） | 検索のみ | 公開の資料を見つけられなかった（個人の節でも発信先を見つけられなかった） |

## QA について発信している日本の個人

テストの考え方を発信している日本の個人（#138）。列は海外の「QA について発信している個人」と同じ。2026-12-28 に、本人のブログ・Speaker Deck の一覧を開いて、2026 年のテスト・品質の発信の数と最新の発信を数えた。

- 公開されている著作・発信だけを扱い、私生活などの個人の情報は書かない。良い・悪いの評価はしない
- 有料の本・講座は書名・名前だけを書き、中身には触れない
- 発信の量: 海外の個人の表と同じ（`多い` は 2026 年にテスト・品質の発信が 5 件以上、`ある` は 1〜4 件）。テスト以外の記事は数えない
- Speaker Deck の一覧には資料ごとの日付が出ないので、題に年や版（`202604 Edition` など）があるものだけを数えた

| 名前 | 主な発信先 | 主な著作・取り組み | 発信の量 | 2026 年のテスト・品質の発信 | 最新の発信 | 確認 |
| --- | --- | --- | --- | --- | --- | --- |
| 風間裕也（ブロッコリー） | <https://nihonbuson.hatenadiary.jp/> ・ <https://speakerdeck.com/nihonbuson> ・ポッドキャスト B-Testing.fm（2026-01 開始、毎週） | 『Agile Testing Condensed』『The BDD Books - Discovery』『A Practical Guide to Testing in DevOps』の日本語版の翻訳。2027-01 に『いちばんはじめに受けたかったソフトウェアテストの授業』（翔泳社）を出す | 多い | ブログで 5 件（1 ページ目） | 2026-12-22 ソフトウェアテストの書籍を2027年1月に出版します！ | 2026-12-28 |
| 井芹洋輝（goyoki） | <https://goyoki.hatenablog.com/> ・ <https://speakerdeck.com/goyoki> | 本『ソフトウェアテスト徹底指南書』『ソフトウェア品質保証ガイド』（2026-08）。テスト設計コンテストの審査 | ある | ブログで 4 件（1 ページ目） | 2026-12-25 ユニットテストではなくコンポーネントテストを実施しよう。テストピラミッドを変えよう | 2026-12-28 |
| 和田卓人（t_wada） | <https://t-wada.hatenablog.jp/> ・ <https://speakerdeck.com/twada> | 「質とスピード」（日本の定番の資料）。TDDBC の出題者 | ある | 2 件（ブログの TDD のセッションログ、Speaker Deck の「AI時代のTDD 202604 Edition」） | 2026-10-28 素のClaude CodeとTDDで初見のお題に挑む ― TDDBC仙台11thのセッションログを公開します | 2026-12-28 |
| 松尾和昭（KazuCocoa） | <https://kazucocoa.blog/> （`kazucocoa.wordpress.com` から転送） | Appium のコミッター（CodeZine の著者紹介による） | ある | 3 件（1 ページ目の 10 件はすべて 2026 年。ほかはエージェントの文脈の設計の記事） | 2026-12-24 Three taps, four calls or ten? Testing a WKWebView with Appium MCP | 2026-12-28 |

入れなかったもの（2026-12-28 に確認）:

| 名前 | 見たところ | 理由 |
| --- | --- | --- |
| 末村拓也 | <https://speakerdeck.com/tsuemura> ・ <https://note.com/tsuemura> | テスト自動化の資料が多いが、Speaker Deck にも note にも正確な日付が出ず、2026 年の発信を数えられなかった（note に「2026年もTokyoTestFestをやります」が「1か月前」と出ている）。次に見るときにブラウザで日付を確かめる |
| kyon_mm | <https://speakerdeck.com/kyonmm> | 「AI時代の品質はテストプロセスの作り直し」などテスト・品質の資料はあるが日付が出ず、題に年があるテストの資料は 2025 年のものだけだった |
| 湯本剛 | `speakerdeck.com/tsuyoshiyumoto`（404）・`ytte.co.jp`（名前を引けない） | 発信先を見つけられなかった |
| 池田暁 | `speakerdeck.com/akiraikeda`（404） | 発信先を見つけられなかった |
| 西康晴 | `note.com/y_nishi`（記事なし）・`speakerdeck.com/y_nishi`（404） | 発信先を見つけられなかった |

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

## 海外の会社の QA・テスト

事業会社がテスト・品質について書いたもの（#114）。観点は日本の会社の表と同じ。2026-12-27 に、各社のエンジニアリングブログのテストのタグ・検索のページを開いて、2026 年のテスト・品質の記事の数と最新の記事を数えた。自動の取得を断るサイト（Netflix・Shopify・Atlassian）は Chrome で開いた。

- 発信の量: 日本の会社の表と同じ（`多い` は 2026 年に 5 件以上、`ある` は 1〜4 件）
- 会社の名前は出典として書くだけで、良い・悪いの評価はしない

| 会社 | 主な発信先 | 発信の量 | 2026 年のテスト・品質の記事 | 最新の記事 | 確認 |
| --- | --- | --- | --- | --- | --- |
| Google | <https://testing.googleblog.com/> | 多い | 8 件（ブログ全体。Testing on the Toilet の短い記事が中心） | 2026-10-05 Two-Way Doors: Don't Code Yourself into a Corner | 2026-12-27 |
| GitLab | <https://handbook.gitlab.com/handbook/engineering/infrastructure-platforms/developer-experience/> （ハンドブック。品質の部門のページは無くなり、Developer Experience にまとめられた） | ある | ブログではなくハンドブック。Test Governance のグループは廃止され、テストは機能のチームが持つ。CI の失敗の分類・テストの所要時間・Flaky の率などの指標を公開している | 2026-12-07 ハンドブックの更新（Developer Experience の目標。エージェントでの開発を前提にする） | 2026-12-27 |
| Slack | <https://slack.engineering/?s=testing> （テストのカテゴリーは無く、検索） | ある | 1 件（検索の 1 ページ目） | 2026-06-11 Agentic Testing: Where Agents Fit in the E2E Testing Stack | 2026-12-27 |
| Meta | <https://engineering.fb.com/category/developer-tools/> （テストのカテゴリーは無い） | ある | 1 件 | 2026-10-15 Sapienz（テストの自動生成）が ISSTA 2026 の Impact Paper Award を受けた記事 | 2026-12-27 |
| Airbnb | <https://airbnb.tech/> （テストのトピックは無い） | ある | 1 件 | 2026-10-06 Beyond synthetic testing（本番の DB の負荷を記録して再生する） | 2026-12-27 |

入れなかったもの（2026-12-27 に確認。テスト・品質の発信が見当たらない、または更新が止まっている）:

| 会社 | 見たところ | 理由 |
| --- | --- | --- |
| Uber | <https://www.uber.com/en-US/blog/engineering/> | テストのカテゴリーが無く、2026 年の記事の題にテストが無い。近いのは 2026-12-03 の本番での切り替えの検証の記事 |
| Spotify | <https://engineering.atspotify.com/tag/testing> | testing タグはあるが、出てくるのは A/B テストの統計の記事（2026-09-08）だけ |
| Netflix | <https://netflixtechblog.com/search?q=testing> | testing のトピックが無く、検索で出たのは A/B テストの記事だけ |
| Shopify | <https://shopify.engineering/> | テストのトピックが無い（`/topics/testing` は 404）。トップに出る記事にもテストの記事が無い |
| Atlassian | <https://www.atlassian.com/blog> | エンジニアリングのブログが全体のブログに統合され、トップにテスト・品質の記事が無い |
| Microsoft（Playwright のチーム） | <https://dev.to/playwright> ・ <https://playwright.dev/community/conference-videos> | ブログの最新は 2024-09、動画の一覧は 2025 年まで。Playwright の変更は上の「海外」の表のリリースで見る |

## QA について発信している個人

テストの考え方を発信している個人（#114）。2026-12-27 に、本人のブログ・ニュースレターの一覧（取れないときは RSS）を開いて、2026 年のテスト・品質の発信の数と最新の発信を数えた。

- 公開されている著作・発信だけを扱い、私生活などの個人の情報は書かない。良い・悪いの評価はしない
- 有料の本・講座は書名・名前だけを書き、中身には触れない
- 発信の量: 会社の表と同じ（`多い` は 2026 年にテスト・品質の発信が 5 件以上、`ある` は 1〜4 件）。AI など、テスト以外の記事は数えない

| 名前 | 主な発信先 | 主な著作・取り組み | 発信の量 | 2026 年のテスト・品質の発信 | 最新の発信 | 確認 |
| --- | --- | --- | --- | --- | --- | --- |
| Michael Bolton | <https://developsense.com/blog> | Rapid Software Testing（James Bach と。講座は有料） | 多い | 10 件（1 ページ目。2026-07〜12） | 2026-12-21 "All Code Is a Liability." No It Isn't, Dammit. | 2026-12-27 |
| James Bach | <https://www.satisfice.com/blog> ・ <https://rapid-software-testing.com/> | Rapid Software Testing（Michael Bolton と） | 多い | 10 件（1 ページ目。2026-03〜10） | 2026-10-01 Software Engineers Are Becoming More Like Lawyers | 2026-12-27 |
| Lisa Crispin | <https://lisacrispin.com/agile-testing-blog/> | 本『Agile Testing』『More Agile Testing』（Janet Gregory と） | 多い | 6 件（1 ページ目） | 2026-12-21 Agile Testing Days のワークショップでの AI を使った協働のアイデア | 2026-12-27 |
| Lisa Crispin・Janet Gregory | <https://agiletestingfellow.com/blog> （Agile Testing Fellowship。2 人の共著の記事） | 同上。講座は有料 | 多い | 7 件 | 2026-12-11 Talking about courage | 2026-12-27 |
| Alan Page | <https://angryweasel.substack.com/> （ニュースレター）・ <https://moderntesting.org/> （Modern Testing の原則、AB Testing ポッドキャスト） | Modern Testing の原則（Brent Jensen と）・本『Start Differently』（2026-12） | 多い | 12 件（アーカイブの 1 ページ目。2026-09〜12。テスト・品質の話は 5 件ほど） | 2026-12-20 Why Smart People do Dumb Things（品質の話は 2026-12-13 Ship It） | 2026-12-27 |
| Maaret Pyhäjärvi | <https://visible-quality.blogspot.com/> | 探索的テスト | ある | 3 件以上（ページの途中までしか取れなかった） | 2026-12-18 Blogging behind calendar doors | 2026-12-27 |
| Angie Jones | <https://angiejones.tech/blog/> （日付は <https://angiejones.tech/feed/> で確認） | Test Automation University の講座 | ある | 2 件（2026 年は 10 件で、ほかは AI エージェントの記事） | 2026-07-05 Test Pyramid for AI Agents（AI のレビューのリスクベースの進め方は 2026-12-22） | 2026-12-27 |

入れなかったもの（2026-12-27 に確認）:

| 名前 | 見たところ | 理由 |
| --- | --- | --- |
| Elisabeth Hendrickson | <https://curiousduck.io/> | 最新の記事が 2025-03 で、2026 年の発信が無い。本『Explore It!』は定番の扱いで、要点を書くときに公開されている紹介の範囲で触れる |
| Janet Gregory（個人のブログ） | <https://janetgregory.ca/blog/> | 最新の記事が 2025-08。2026 年の発信は Agile Testing Fellowship のブログ（上の表）で見る |
| Debbie O'Brien | <https://debbie.codes/blog/> | 2026 年の記事は 8 件あるが、テスト・品質の話題ではない（キャリア・CSS・AI など） |

## 定番の技術記事

テストの考え方の定番になっている記事（#114）。古くても今も参照されているものを入れ、頻度は決めない（月ごとのまとめや比べる表で考え方を引くときに読む）。2026-12-26 に 1 件ずつ開いて、題・著者・公開日を確かめた。

- 公開日は記事に書かれている日。改訂の記録がある記事は最後の改訂の日も書く
- 確認の列の「題・日付のみ」は、ページは開けたが本文を取れず、題・著者・日付だけを確かめたもの。要点を書くときに読み直す
- 開けなかったもの: Cindy Sridharan「Testing in Production, the safe way」（Medium。403 で開けなかったので入れていない）

| 記事 | 著者 | URL | 公開 | テーマ | このリポジトリでの使いどころ | 確認 |
| --- | --- | --- | --- | --- | --- | --- |
| Test Pyramid | Martin Fowler | <https://martinfowler.com/bliki/TestPyramid.html> | 2012-05-01（改訂 2017-11-15） | テストの粒度ごとの数の配分。UI を通すテストは少なく | 外部 E2E だけを持つこのリポジトリの立ち位置を説明するとき | 2026-12-26 |
| The Practical Test Pyramid | Ham Vocke | <https://martinfowler.com/articles/practical-test-pyramid.html> | 2018-02-26 | テストピラミッドを実際のサービスでどう組むか（単体・結合・契約・UI・E2E） | 同上。e2e で何を持ち、何をアプリ側に任せるか | 2026-12-26 |
| Eradicating Non-Determinism in Tests | Martin Fowler | <https://martinfowler.com/articles/nonDeterminism.html> | 2011-04-14 | Flaky なテストはすぐ隔離して直す。原因の分類（分離不足・非同期・外部サービス・時刻・資源の漏れ） | e2e のステージングでの失敗の切り分け、ダッシュボードの失敗の分類 | 2026-12-26 |
| Contract Test | Martin Fowler | <https://martinfowler.com/bliki/ContractTest.html> | 2011-01-12（改訂 2018-01-01） | テストダブルが本物のサービスと同じ形を返すかを定期的に確かめる | 外部の API に頼るテストを作るときの考え方 | 2026-12-26 |
| Testing Strategies in a Microservice Architecture | Toby Clemson | <https://martinfowler.com/articles/microservice-testing/> | 2014-11-18 | マイクロサービスでの単体・結合・コンポーネント・契約・E2E の分け方（スライド形式） | 同上 | 2026-12-26（目次のみ） |
| Just Say No to More End-to-End Tests | Mike Wacker（Google Testing Blog） | <https://testing.googleblog.com/2015/04/just-say-no-to-more-end-to-end-tests.html> | 2015-04-22 | E2E を増やしすぎない。コメント欄では反対の意見も多い | 外部 E2E を足すかどうかの判断。反対の意見も合わせて読む | 2026-12-26（題・日付のみ） |
| Flaky Tests at Google and How We Mitigate Them | John Micco（Google Testing Blog） | <https://testing.googleblog.com/2016/05/flaky-tests-at-google-and-how-we.html> | 2016-05-27 | 大規模なテストでの Flaky の扱い（再実行・CI の関門から外す） | e2e の再実行の方針 | 2026-12-26（題・日付のみ） |
| Test Flakiness - One of the main challenges of automated testing | George Pirocanac（Google Testing Blog） | <https://testing.googleblog.com/2020/12/test-flakiness-one-of-main-challenges.html> | 2020-12-16 | Flaky の原因の分類と切り分けの手順 | 失敗の分類（製品の不具合か、テスト・環境の問題か） | 2026-12-26（題・日付のみ） |
| Write tests. Not too many. Mostly integration. | Kent C. Dodds | <https://kentcdodds.com/blog/write-tests> | 2019-07-13 | 網羅率より安心の量で考える。結合テストを中心に | テストの量の決め方 | 2026-12-26 |
| The Testing Trophy and Testing Classifications | Kent C. Dodds | <https://kentcdodds.com/blog/the-testing-trophy-and-testing-classifications> | 2021-06-03 | Testing Trophy は費用対効果の目安。分類の呼び方より、安心・速さ・信頼できる失敗が大事 | 同上 | 2026-12-26 |
| Software Engineering at Google 11 章 Testing Overview | Adam Bender（編 Tom Manshreck） | <https://abseil.io/resources/swe-book/html/ch11.html> | 記載なし（本は 2020 年） | テストをサイズ（使う資源）とスコープ（見る範囲）で分ける。単体・結合・E2E の目安の比率 | テストの分類と、risk/ の優先度との対応 | 2026-12-26 |
