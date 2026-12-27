---
name: ci-check
description: CI（.github/workflows/lint.yml）と同じ静的なチェック（markdownlint・shellcheck・e2e の check.sh・exploratory の lint と selftest・dashboards / risk / insights のスクリプトのテスト）をローカルで流し、落ちたものを直す。PR を出す前・push する前・「CI を通して」「lint を流して」と言われたときに使う。
---

# ci-check

`master` は ruleset で lint.yml の 5 つの job を必須にしているので、1 つでも落ちた PR はマージできない。push する前にローカルで同じチェックを流す。

## 流し方

チェックの中身の正本は `.github/workflows/lint.yml`。ここに中身を書き写さない（ずれるため）。毎回 lint.yml を読んでから流す。

1. `.github/workflows/lint.yml` を読み、job の一覧と各 job の `run:` を確かめる
2. 下の「選び方」で流す job を決める
3. 各 job の `run:` を、その job の `defaults.run.working-directory`（無ければリポジトリのルート）で順に流す。1 つが落ちても、ほかの job は最後まで流す
4. job ごとに OK / NG / SKIP をまとめる

### ローカルでの読み替え

lint.yml の `run:` をそのまま流すが、次だけ読み替える。`uses:`（checkout・setup-node・upload-artifact）の手順は飛ばす。

- `npm ci`: `node_modules` があれば飛ばす。無ければ流す
- `npx playwright install --with-deps chromium`: `--with-deps` を外す（Linux の依存を入れる指定のため）。chromium が入っていれば飛ばしてよい
- shellcheck: 入っていなければ Docker で流す（`git ls-files -z '*.sh' | xargs -0 docker run --rm -v "$PWD:/mnt" -w /mnt koalaman/shellcheck:v0.10.0`）。Docker も無ければ SKIP にし、`brew install shellcheck` を案内する
- `--version` を出すだけの手順は飛ばしてよい

## 選び方

変更したファイル（`git diff --name-only master...HEAD` と未コミットの変更）で絞ってよい。迷ったら全部流す。

- `.md` → markdownlint
- `.sh` → shellcheck（e2e の `scripts/` なら e2e の静的チェックも）
- `e2e/playwright-next-article-share-app/` → e2e の静的チェック
- `exploratory/next-article-share-app/` → exploratory（selftest があるので数分かかる）
- `dashboards/`・`risk/`・`insights/security/` のスクリプトかテスト → リリースの判断のスクリプトのテスト
- `lint/eslint.base.mjs`・`.prettierrc.json` → e2e と exploratory
- `.github/workflows/lint.yml` → 全部

PR を出す直前は全部流す。

## 落ちたとき

1. 出力から指摘を読み、直す。機械的に直せるものは次で直す
   - Markdown: `npx markdownlint-cli2@0.25.0 --fix`（ルートで）
   - Prettier: 各プロジェクトで `npm run format`
2. わざとのものは消さずに、理由を書いて残す（AGENTS.md の決まり）
   - ESLint: `// eslint-disable-next-line <ルール> -- 理由`
   - markdownlint・shellcheck: 設定か行ごとの無効化に理由を書く
3. 落ちた job だけ流し直し、OK になるまで繰り返す
4. 最後にユーザーへ、流した job・直したこと・残した指摘（理由つき）を報告する。SKIP した job があれば、CI では流れることも書く

## 守ること

- lint.yml のチェックはアプリ・ステージング・GitHub の API に接続しない。この skill でテスト（`npm test`・`scripts/run.sh stg` など）を流さない
- 型チェックに `npx tsc` を使わない（lint.yml のとおり `npm run typecheck` を使う）
- 指摘を通すためにテストを消したり、ルールを丸ごと無効にしたりしない
- lint.yml を直さない。CI に合わせてローカルを直す（lint.yml を変えたいときはユーザーに確かめる）
