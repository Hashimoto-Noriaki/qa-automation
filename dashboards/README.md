# dashboards

テストの結果と、リリースしてよいかの判断の材料を見るダッシュボード（[#23](https://github.com/Hashimoto-Noriaki/qa-automation/issues/23)）。QA の情報源と記事（`insights/`）を見るダッシュボードもここに置く（[#135](https://github.com/Hashimoto-Noriaki/qa-automation/issues/135)）。

- ダッシュボードの本体は claude.ai の Artifact（Data 型）に置く。閲覧には claude.ai へのサインインと共有が必要
- このディレクトリには、Artifact に載せるデータを作るスクリプト（`scripts/`）と、ページの HTML の控え（`<アプリ>/<ダッシュボード>/index.html`）を置く。Artifact のページを直したら、控えも同じ PR で直す
- 数字の正本は元のデータのまま（自動化の状況は registry、優先度は台帳、リスク優先度は `risk/`）。ダッシュボード側で値を直さない
- Artifact に載せたファイルは、ダッシュボードを開ける人全員が中身を読める。アカウントの情報など、外に出せないものは入れない

## 一覧（next-article-share-app）

| ダッシュボード | 見るもの | 元のデータ | 更新 | 状態 |
| --- | --- | --- | --- | --- |
| [Regression Result](https://claude.ai/artifact/9NU8tDbKgK2crcvgjqz9zb) | ステージングでの自動テストの結果を、台帳の優先度（P1〜P3）・リスク優先度（R1〜R4）・機能ごとに見る。P1 の NG の件数 | Playwright の json の結果・台帳の CSV・registry・リスク優先度の表 | 手動（[手順](#regression-result-の更新)） | ✅ |
| [Staging Issues](https://claude.ai/artifact/NKigxnkTKcac5GRmw5ukDB) | ステージングで見つかったアプリの不具合の件数・未解決の P1・見つけてから閉じるまでの時間 | アプリの GitHub Issue（`found-in-stg` ラベル）・registry・リスク優先度の表・台帳の CSV | 手動（[手順](#staging-issues-の更新)） | ✅ |
| [QA Decision](https://claude.ai/artifact/CdLdmgKMX2qAs5bUeBhw7k) | リリースの判定の案（No-Go / 判断待ち / Go）と、止める理由・判断が要るものの一覧 | 上の 2 つと同じ JSON・アプリの GitHub Issue（`blocker` ラベル） | 手動（[手順](#qa-decision-の更新)） | ✅ |

## 一覧（アプリに依存しないもの）

| ダッシュボード | 見るもの | 元のデータ | 更新 | 状態 |
| --- | --- | --- | --- | --- |
| [QA Insights](https://claude.ai/artifact/4NV2XhWdP6dakYPyLFTXrW) | QA の業界の情報源（日本・海外の情報源・会社・定番の資料・個人）と、月ごとのまとめの記事。上の切り替えで日本と海外を分けて見る。種類・分類・次の行動で絞り込み、次に読む候補（未確認・本文を読んでいない・確認から 6 か月）を出す | `insights/industry/sources.md`・`insights/industry/YYYY/YYYY-MM.md` | 手動（[手順](#qa-insights-の更新)） | ✅ |

## regression-result の更新

自動では更新されないので、ステージングで全件を流したら次の手順で作り直す。コマンドはリポジトリのルートで実行する。

1. `e2e/playwright-next-article-share-app` で `./scripts/run.sh stg` を流す。同じディレクトリの `reports/results.json`（git 管理外）に json の結果が出る。`--reporter=list` などを付けると json が出ない。逆に、`--reporter` を付けずに `npx playwright test --list` を流すと、テストの一覧だけ（全件 skipped）で上書きされる（`check.sh` は上書きしない。#120）
2. 台帳の Artifact の「CSV で書き出す」で CSV を出す（`~/Downloads/regression-test-cases-YYYYMMDD.csv`）
3. JSON を作る

   ```bash
   APP=$(gh run list -R Hashimoto-Noriaki/next-article-share-app -w "Deploy Staging" -s success -L 1 --json headSha -q '.[0].headSha[:7]')
   python3 dashboards/scripts/build-regression-result.py --ledger ~/Downloads/regression-test-cases-YYYYMMDD.csv \
     --env stg --app-commit "$APP" > dashboards/out/regression-result.json
   ```

   渡す結果は全件を流したものだけにする（`@smoke` や `-g` で絞った結果だと、流していない自動のケースが `not_run` になる。`prod` は `@smoke` のみなので使わない）。`not_run` があるときや結果が 24 時間より古いときは、stderr に警告が出る。`--list` で上書きされた結果（全件 skipped で、どのテストも流れていない）を渡すと、エラーで止まる。

4. Claude Code に「regression-result を `dashboards/out/regression-result.json` で更新して」と頼む（Artifact の Sources から差し替えてもよい）

- 行は台帳のケース 1 件につき 1 行。結果は passed / failed / flaky / skipped / 未実行（registry では自動だが流れていない）/ 手動（registry で対象外）。1 つのケースに複数のテストがあれば、いちばん悪い結果をとる
- `--app-commit` は直近で成功した Deploy Staging の commit。テストを流した時点のステージングと同じとは限らないので、デプロイの最中には流さない

## staging-issues の更新

アプリの Issue を立てた・閉じたときに作り直す。

1. ステージングで見つけた不具合の Issue には、アプリのリポジトリの `found-in-stg` ラベルを付ける（立てるときに付ける。開発中の不具合には付けない）。本文にケース ID（`ART-008` など）を書くと、ケースと結びつく（本文の型は [`bug-report.md`](../bug-report.md)。`■ケース ID` の欄がある）
2. JSON を作る（台帳の CSV は無くてもよい。無いと優先度が空になる）

   ```bash
   python3 dashboards/scripts/build-staging-issues.py --ledger ~/Downloads/regression-test-cases-YYYYMMDD.csv \
     > dashboards/out/staging-issues.json
   ```

3. Claude Code に「Staging Issues を `dashboards/out/staging-issues.json` で更新して」と頼む

- 優先度・リスクは、Issue に結びついたケースのうちいちばん高いもの
- 「直した PR」は GitHub が Issue に結びつけた PR だけ。アプリの PR の本文に `Closes #<番号>` が無いと出ない（FEEDBACK.md の RET-002）
- ブロッカー（リリースを止める不具合）の基準は [uat/docs/guideline.md](../uat/docs/guideline.md) 2 章、判定したときの `blocker` ラベルの付け方は [uat/README.md](../uat/README.md)。スクリプトは `blocker` ラベルがあれば `blocker: true` を出す（Staging Issues のページには出していない。QA Decision で使う）

## qa-decision の更新

リリース前の確認で、上の 2 つを作り直したら続けて行う。判定はページの中で、[uat/docs/guideline.md](../uat/docs/guideline.md) 2 章「ブロッカー」の基準で計算する（基準を変えたら、このページの計算も同じ PR で直す）。

1. regression-result と staging-issues の JSON を、上の手順で作る（`dashboards/out/` の同じファイルを使う）
2. `blocker` ラベルの Issue の JSON を作る（staging-issues と同じスクリプトでラベルだけ変える）

   ```bash
   python3 dashboards/scripts/build-staging-issues.py --label blocker --ledger ~/Downloads/regression-test-cases-YYYYMMDD.csv \
     > dashboards/out/blocker-issues.json
   ```

3. Claude Code に「QA Decision を `dashboards/out/` の 3 つの JSON で更新して」と頼む

| 区分 | 当たるもの | 判定への効き方 |
| --- | --- | --- |
| ブロッカー | P1 のケースが NG（failed）・未解決の `blocker` の Issue | 1 件でもあれば No-Go |
| 要判断 | P2 のケースが NG・優先度が空など P1〜P3 以外のケースが NG・R1 なのに P3 のケースが NG・`found-in-stg` の未解決で `blocker` の判定がまだの Issue | ブロッカーが 0 件でも「判断待ち」 |
| 未確認 | 流していない P1 のケース（未実行・スキップ・手動）・ステージング以外の結果・結果が 0 件・結果が未知の値のケース | 同上 |
| 参考 | P3 の NG・流し直して通ったもの（flaky） | 効かない（記録に残す） |

- 出すのは判定の案だけ。確定するのはリリースしてよいかを判断する人で、確定した判断はリリースごとの記録に書く
- SV0 の事象（権限のすり抜けなど）はケースが無くてもブロッカーだが、ページが数えるのは Issue に `blocker` ラベルを付けてから
- ガイドラインでは 2 回続けて落ちたものだけを NG にする。手元で流すと Playwright の retries が 0（CI だけ。通常は 1 回、タイムアウトと `net::ERR_*` は 3 回）なので、1 回落ちただけでも failed になる。failed が出たらそのテストを流し直し、また落ちたときだけブロッカー・要判断として扱う。retries で通ったものは flaky になり、参考に入る

## qa-insights の更新

`insights/industry/sources.md` か月ごとのまとめを直したら作り直す。コマンドはリポジトリのルートで実行する。

1. ファイルを作る

   ```bash
   python3 dashboards/scripts/build-insights-sources.py --out-dir dashboards/out
   ```

   `dashboards/out/insights-sources.json`（情報源の表の 1 行につき 1 件）と `dashboards/out/insights-articles.json`（記事 1 件につき 1 件）ができる。どちらも `{rows, meta}` の形で、`meta` に作ったスクリプトの全文と元のファイルの名前が入る。`--today` で基準の日を、`--stale-months`（既定 6）で「確認から日がたった」とみなす月数を変えられる

2. Claude Code に「QA Insights を `dashboards/out/` の 2 つのファイルで更新して」と頼む（Artifact の Sources から差し替えてもよい）

- `sources.md` に `##` の節を足したら、スクリプトの `SECTIONS` にも足す（足さないと、その節の表は読まない）。列を足したら `COLUMNS` にも足す
- 「入れなかったもの」の表の行は `included` が「入れなかった」になる。「参考」の表（日本の会社の表の下のテストの専門会社）は `reference` が true
- 次に読む候補は、「確認」の列が未確認・題・日付のみ・目次のみ・検索のみのものと、確認の日から 6 か月たったもの。休止と入れなかった行は入れない
- 記事の「次の行動」は、括弧の前の言葉で 5 つ（Issue・コメント / 直す / 比べる表 / 様子を見る / 何もしない）に分ける。どれにも当たらないものは「そのほか」で、ページのグラフと絞り込みにも出る
- 載せるのは `insights/industry/` だけ。`insights/security/` とアプリごとのテーマのファイル（`insights/<アプリ>/`）は読まない
- このダッシュボードに載せたファイルは、ダッシュボードを開ける人全員が中身を読める（`insights/` に置いてよいのは公開の情報だけなので、出してよい）

## テスト

判定（qa-decision の `window.qdFindings` と `verdict`）と 2 本のスクリプトには、小さな入力の例で確かめるテストがある（[#111](https://github.com/Hashimoto-Noriaki/qa-automation/issues/111)）。リポジトリのルートで流す。アプリにも GitHub にも接続しない（`gh` を呼ぶところはテストで差し替える）。PR では `.github/workflows/lint.yml` の「リリースの判断のスクリプトのテスト」で流れる。

```bash
python3 -m unittest discover -s dashboards/tests     # build-regression-result.py・build-staging-issues.py・build-insights-sources.py
node --test 'dashboards/tests/*.test.mjs'           # qa-decision の判定（Node 22 以上）
```

- 入力の例は `tests/fixtures/`（中身は同じディレクトリの `README.md`）。スクリプトもテストも標準ライブラリだけで、`package.json` は置かない
- qa-decision のテストは、ページの控え（`next-article-share-app/qa-decision/index.html`）から `<script>` を取り出し、`dash` を差し替えて読む。判定を直したら、Artifact と控えを同じ PR で直し、テストの例も足す。控えを直し忘れると、テストは古い計算を見る
- [#98](https://github.com/Hashimoto-Noriaki/qa-automation/pull/98) でふさいだ「Go が誤って出る穴」（結果が 0 件・`blockers` に無い blocker の Issue・優先度が空の NG と未知の結果）は、テスト名の先頭が「#98 の穴」のもの。直す前のページで落ちることは次で確かめられる

  ```bash
  git show a884e39^:dashboards/next-article-share-app/qa-decision/index.html > /tmp/qa-decision-old.html
  QD_HTML=/tmp/qa-decision-old.html node --test 'dashboards/tests/*.test.mjs'   # 「#98 の穴」だけが落ちる
  ```

## 構成

```text
dashboards/
  README.md
  scripts/
    build-regression-result.py   # regression-result 用の JSON を作る（標準ライブラリのみ）
    build-staging-issues.py      # staging-issues 用の JSON を作る（gh を使う）
    build-insights-sources.py    # QA Insights 用の 2 つのファイルを作る（標準ライブラリのみ）
  next-article-share-app/
    regression-result/index.html # Artifact のページの控え
    staging-issues/index.html
    qa-decision/index.html
  insights/
    sources/index.html           # QA Insights のページの控え（アプリに依存しない）
  tests/                         # 上の 4 つのテスト（入力の例は tests/fixtures/。insights は tests/fixtures/insights/）
  out/                           # スクリプトの出力（git 管理外）
```
