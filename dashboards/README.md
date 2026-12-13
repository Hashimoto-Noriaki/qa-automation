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
| staging-issue-dashboard | ステージングで見つかったアプリの不具合（GitHub Issue）の状態 | アプリの GitHub Issue | — | ⬜ 未着手 |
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

## 構成

```text
dashboards/
  README.md
  scripts/
    build-regression-result.py   # regression-result 用の JSON を作る（標準ライブラリのみ）
  next-article-share-app/
    regression-result/index.html # Artifact のページの控え
  out/                           # スクリプトの出力（git 管理外）
```
