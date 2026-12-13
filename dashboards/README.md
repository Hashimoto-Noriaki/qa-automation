# dashboards

テストの結果と、リリースしてよいかの判断の材料を見るダッシュボード（[#23](https://github.com/Hashimoto-Noriaki/qa-automation/issues/23)）。

- ダッシュボードの本体は claude.ai の Artifact（Data 型）に置く。閲覧には claude.ai へのサインインと共有が必要
- このディレクトリには、Artifact に載せるデータを作るスクリプト（`scripts/`）と、ページの HTML の控え（`<アプリ>/<ダッシュボード>/index.html`）を置く。Artifact のページを直したら、控えも同じ PR で直す
- 数字の正本は元のデータのまま（自動化の状況は registry、優先度は台帳、リスク優先度は `risk/`）。ダッシュボード側で値を直さない
- Artifact に載せたファイルは、ダッシュボードを開ける人全員が中身を読める。アカウントの情報など、外に出せないものは入れない

## 一覧（next-article-share-app）

| ダッシュボード | 見るもの | 元のデータ | 更新 | 状態 |
| --- | --- | --- | --- | --- |
| [Regression Result](https://claude.ai/artifact/9NU8tDbKgK2crcvgjqz9zb) | ステージングでの自動テストの結果を、台帳の優先度（P1〜P3）・リスク優先度（R1〜R4）・機能ごとに見る。P1 の NG の件数 | Playwright の json の結果・台帳の CSV・registry・リスク優先度の表 | 手動（[手順](#regression-result-の更新)） | ✅ |
| [Staging Issues](https://claude.ai/artifact/NKigxnkTKcac5GRmw5ukDB) | ステージングで見つかったアプリの不具合の件数・未解決の P1・見つけてから閉じるまでの時間 | アプリの GitHub Issue（`found-in-stg` ラベル）・registry・リスク優先度の表・台帳の CSV | 手動（[手順](#staging-issues-の更新)） | ✅ |
| qa-decision | 上の 2 つを合わせた Go / No-Go | 上の 2 つ | — | ⬜ 未着手（No-Go の線は [#75](https://github.com/Hashimoto-Noriaki/qa-automation/issues/75) のブロッカーの定義を待つ） |

## regression-result の更新

自動では更新されないので、ステージングで全件を流したら次の手順で作り直す。コマンドはリポジトリのルートで実行する。

1. `e2e/playwright-next-article-share-app` で `./scripts/run.sh stg` を流す。同じディレクトリの `reports/results.json`（git 管理外）に json の結果が出る。`--reporter=list` などを付けると json が出ない
2. 台帳の Artifact の「CSV で書き出す」で CSV を出す（`~/Downloads/regression-test-cases-YYYYMMDD.csv`）
3. JSON を作る

   ```bash
   APP=$(gh run list -R Hashimoto-Noriaki/next-article-share-app -w "Deploy Staging" -s success -L 1 --json headSha -q '.[0].headSha[:7]')
   python3 dashboards/scripts/build-regression-result.py --ledger ~/Downloads/regression-test-cases-YYYYMMDD.csv \
     --env stg --app-commit "$APP" > dashboards/out/regression-result.json
   ```

   渡す結果は全件を流したものだけにする（`@smoke` や `-g` で絞った結果だと、流していない自動のケースが `not_run` になる。`prod` は `@smoke` のみなので使わない）。`not_run` があるときや結果が 24 時間より古いときは、stderr に警告が出る。

4. Claude Code に「regression-result を `dashboards/out/regression-result.json` で更新して」と頼む（Artifact の Sources から差し替えてもよい）

- 行は台帳のケース 1 件につき 1 行。結果は passed / failed / flaky / skipped / 未実行（registry では自動だが流れていない）/ 手動（registry で対象外）。1 つのケースに複数のテストがあれば、いちばん悪い結果をとる
- `--app-commit` は直近で成功した Deploy Staging の commit。テストを流した時点のステージングと同じとは限らないので、デプロイの最中には流さない

## staging-issues の更新

アプリの Issue を立てた・閉じたときに作り直す。

1. ステージングで見つけた不具合の Issue には、アプリのリポジトリの `found-in-stg` ラベルを付ける（立てるときに付ける。開発中の不具合には付けない）。本文にケース ID（`ART-008` など）を書くと、ケースと結びつく
2. JSON を作る（台帳の CSV は無くてもよい。無いと優先度が空になる）

   ```bash
   python3 dashboards/scripts/build-staging-issues.py --ledger ~/Downloads/regression-test-cases-YYYYMMDD.csv \
     > dashboards/out/staging-issues.json
   ```

3. Claude Code に「Staging Issues を `dashboards/out/staging-issues.json` で更新して」と頼む

- 優先度・リスクは、Issue に結びついたケースのうちいちばん高いもの
- 「直した PR」は GitHub が Issue に結びつけた PR だけ。アプリの PR の本文に `Closes #<番号>` が無いと出ない（FEEDBACK.md の RET-002）
- ブロッカー（リリースを止める不具合）の基準は [uat/docs/guideline.md](../uat/docs/guideline.md) 2 章、判定したときの `blocker` ラベルの付け方は [uat/README.md](../uat/README.md)。スクリプトは `blocker` ラベルがあれば `blocker: true` を出す（ページにはまだ出していない。qa-decision で使う）

## 構成

```text
dashboards/
  README.md
  scripts/
    build-regression-result.py   # regression-result 用の JSON を作る（標準ライブラリのみ）
    build-staging-issues.py      # staging-issues 用の JSON を作る（gh を使う）
  next-article-share-app/
    regression-result/index.html # Artifact のページの控え
    staging-issues/index.html
  out/                           # スクリプトの出力（git 管理外）
```
