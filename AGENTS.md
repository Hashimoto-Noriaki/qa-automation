# AGENTS.md

このリポジトリで作業する AI コーディングエージェント向けのガイド。

## リポジトリの性質

テスト対象アプリのコードを持たない、外部 QA 用リポジトリ。ドキュメント・テスト名は日本語で書かれている。

- `e2e/` — 独立した Playwright プロジェクト群（一覧・命名・足し方は `e2e/README.md`）。ルートに `package.json` は無く（ワークスペースでもない）、コマンドは各プロジェクトのディレクトリで実行する。
  - `playwright-next-article-share-app` — 別リポジトリ [next-article-share-app](https://github.com/Hashimoto-Noriaki/next-article-share-app) の外部 E2E
- `e2e/<プロジェクト>/test-management/` — テストケースの運用ルール（`README.md`）と、機能ごとの `<機能>/TEST_CASE_ID_REGISTRY.md`（ケース ID と自動テストの対応表）。ケースの中身の正本はリポジトリではなく claude.ai の Artifact（テストケース台帳。URL は `test-management/README.md`。いずれスプレッドシートに移す）。自動化の状況の正本は registry で、台帳の `automation_status` は更新しない。Playwright のテスト名は `[ケースID] タイトル` にし、テストを足す・消す・移す PR では同じ registry も直す。
- `exploratory/` — 探索的テスト。方針はアプリに依存しない `exploratory/docs/guideline.md`、層とアプリの一覧は `exploratory/README.md`。
- `exploratory/next-article-share-app/` — 自動の探索的テスト（画面ごとのコードを書かず巡回してエラー・権限の表・前回との差分を出す）。独立した Playwright プロジェクトで、使い方は `README.md`。探索セッション（2 層目）のチャーターは `charters/`、探索ノートは `sessions/`（書式は各 `README.md`）。巡回中の通信はすべて `src/guard.ts`（安全装置）を通し、POST などの書き込みを遮断する。例外はログイン操作の POST だけで、本番でもこれは許す（セッションを作るだけでデータは書き込まない。上の「本番に向けて書き込み系テストを流さない」の例外）。本番では使い捨てユーザーを作らず、人が渡した既存アカウント（`EXPLORE_EMAIL` / `EXPLORE_PASSWORD`）でログインする。自己テスト（`npm run selftest`）が通らなければ実環境を巡回しない。AI がブラウザを操作する探索セッション層を足す予定（未着手）。
- `uat/` — UAT（受け入れテスト）。方針はアプリに依存しない `uat/docs/guideline.md`、next-article-share-app での読み替え（依頼票はアプリの GitHub Issue、本番では書き込まない、など）と未決事項は `uat/README.md`。UAT は単独の工程にせず、ステージングでの「リリース前の確認」の中でリグレッションの後に行う。確認中は機能フリーズ → コードフリーズで `master` に入れるものを絞り、リリースは確認した commit を指定する。次のリリースの UAT の予測（マージされた PR から依頼票の件数・テスト量・要注意の PR を出し、リリース後に実績と比べる）は `uat/docs/forecast.md`（アプリに依存しない）と `uat/<アプリ>/forecast.md`。予測は候補で判定には使わず、観点を足すときは実行の前に依頼票に足す。
- `uat-automation/` — UAT を自動化する仕組み（キット・夜間の自動実行）の設計。`uat-automation/docs/design.md` はアプリに依存しない。進め方の決まりは `uat/` に書き、ここには二重に書かない。キット（`uat-automation/<アプリ>/`）は未着手で、最初の依頼を手で流すときに design.md 10 章の段階 1 から作る。
- `risk/` — リスクベースドテスト。インパクトの評価（`risk/docs/impact.md`）と、起きやすさを掛けたリスク優先度（R1〜R4）の決め方（`risk/docs/priority.md`）。どちらもアプリに依存しない。e2e の自動化の順番・本番の smoke・UAT の実行順・台帳の優先度（P1〜P3）の見直しに使う。台帳の優先度が正本で、リリースの判断も台帳の優先度で行う。next-article-share-app の影響度リスト（`risk/next-article-share-app/impact-list.tsv`）は AI の下書きで点数は未確定。リスク優先度の表（`priority-table.md`）は `risk/scripts/build-priority.py` で作る生成物で、手で直さない（直すのは TSV の点数）。自動化の状況の正本は registry のままで、どちらもここには二重に持たない。
- `dashboards/` — テストの結果とリリースの判断の材料を見るダッシュボード（#23）。本体は claude.ai の Artifact で、ここにはデータを作るスクリプト（`scripts/`）とページの HTML の控えを置く。一覧・更新の手順は `README.md`。数字の正本は元のデータ（registry・台帳・`risk/`）のままで、ダッシュボード側で直さない。判定（qa-decision）とスクリプトのテストは `tests/`（#111）。判定やスクリプトを直したら、同じ PR でテストの例も足す。
- `insights/` — 外のサイトから品質改善に使えそうな資料を集める場所（#103）。QA の業界の情報（日本と海外。情報源は `industry/sources.md`。年ごとのディレクトリに月ごとのまとめ）と、アプリが使っている技術についての資料（`<アプリ>/` にテーマごと。月で区切らない）。セキュリティのニュース（`security/`）は `security/sources.md` の情報源からスクリプトで取った下書きを読み、関係するものを月ごとにまとめる（#126。アプリに当たる勧告は `<アプリ>/security.md` に詳しく書く。定期実行はまだしない）。アプリの中のデータの集計は置かない。書式と、`FEEDBACK.md`・`dashboards/` との分担は `README.md`。出典の URL と取った日を必ず書き、記事の本文・有料や社外秘の情報は置かない。数字の正本は元のデータのまま。当面は手で集め、定期実行は書式が固まってから決める。
- `FEEDBACK.md` — 品質改善と UX の向上の材料を集める場所。アプリへのバグ未満の気づき・使ってみた感想、導入したものの効果、テスト運用のふりかえり、AI への指摘を 1 行 1 件で書く（列と値は冒頭の表）。バグはアプリの GitHub Issue に立て、ここには書かない。作業の前に「4. AI への指摘」を読み、作業中に気づいたことは同じ PR で足す。
- `bug-report.md` — 不具合の報告書の型と書き方の決まり（#159）。UAT・リグレッション・探索的テストのどれで見つけても、この型で書く。AI は下書きまでで、アプリの Issue を作らない（投稿は人がする）。next-article-share-app での読み替え（出す先・ケース ID・`found-in-stg`）は 5 章。型を skill や README に書き写さない。
- `poc/` — 計画書と評価記録。セキュリティ系ツールの評価（`poc/docs/`）と、外部 E2E の計画（`poc/next-article-share-app/poc-plan.md`）、エルメの公式 LINE を Maestro で操作する PoC（`poc/line-official-maestro/poc-plan.md`、issue #46。テスト用の公式アカウントと規約の確認が済むまでフローを流さない。普段使いの LINE アカウントと本番の公式アカウントでは試さない。合否の基準を満たしたら `e2e/maestro-line-official/` に移す）。
  - `poc/mobile-e2e-dev/poc-plan.md` — [e2e](https://e2e.com/) で Android / iOS のアプリを試す PoC。題材は同じ公式 LINE で、着手の条件と安全のルールは Maestro の PoC を引き継ぐ。AI で操作すると画面がモデルの提供元に送られるので、テスト用の端末・アカウントに限る。
  - `poc/web-e2e-dev/poc-plan.md` — e2e で next-article-share-app の外部 E2E を Web で動かせるかの PoC（issue #125）。独立した npm プロジェクトで、接続先は `APP_URL`。ステージングだけで流し、`e2e explore` は使わない。合格したら Playwright との数値の比較（#106）に進む。
  - `poc/autify/poc-plan.md` — Autify（無料で試せる Aximo）で next-article-share-app の外部 E2E を試す PoC（issue #71）。ステージングとテスト用のアカウントだけで、予算の上限は無料の分（超えるなら Core を 1 か月）。
  - `poc/magicpod/poc-plan.md` — MagicPod で next-article-share-app の外部 E2E を試す PoC（issue #70）。ステージングとテスト用のアカウントだけで、2 週間の無料トライアルの中だけで確かめる（有料の契約はしない）。
  - `poc/targets/`, `poc/tools/` は clone した外部コードの置き場で git 管理外。リポジトリに取り込まない。

ビルドのスクリプトは無い。Playwright の 2 つのプロジェクト（`e2e/playwright-next-article-share-app`・`exploratory/next-article-share-app`）には ESLint（`npm run lint`）・Prettier（`npm run format` / `format:check`）・型チェック（`npm run typecheck`）がある。設定はルートの `lint/eslint.base.mjs`（ESLint のルール）と `.prettierrc.json` に共通で置き、プロジェクトごとに書き写さない。Markdown は Prettier で整形しない。わざと利用者にできない操作（`evaluate`・`route` など）を使うときは `// eslint-disable-next-line <ルール> -- 理由` で行ごとに無効にする。`typescript` は typescript-eslint のために TypeScript 6 の互換パッケージを指しているので、型チェックに `npx tsc` を使わない。`playwright-next-article-share-app` には、型チェック・ESLint・Prettier などをまとめた静的チェック `scripts/check.sh` と、環境を指定して実行する `scripts/run.sh` がある。Markdown は markdownlint（設定はルートの `.markdownlint-cli2.jsonc`、ローカルでは `npx markdownlint-cli2@0.25.0` をルートで実行）、シェルのスクリプトは shellcheck で見る。どちらもルートに `package.json` を置かずに動かす。PR と `master` への push では `.github/workflows/lint.yml` が、markdownlint・shellcheck・e2e の `check.sh`・exploratory の lint と `npm run selftest`・リリースの判断のスクリプト（`dashboards/`・`risk/`）と `insights/security/` のスクリプトのテストをリポジトリ全体に流す（アプリにもステージングにも GitHub の API にも接続しない）。指摘は 0 件に保ち、わざとのものは設定か行ごとの無効化で理由を書いて残す。`master` は ruleset でこの 5 つの job を必須にしているので、落ちた PR はマージできない。job の名前を変える・足す・消すときは ruleset も直す（直さないとどの PR もマージできなくなる）。push の前にローカルで同じチェックを流すときは skill の ci-check（`.claude/skills/ci-check/SKILL.md`。lint.yml を読んで流すので、チェックの中身は書き写さない）を使う。PR のタイトルと本文は skill の pr-description（`.github/pull_request_template.md` を読んで埋める）で作る。Claude Code の Bash は、実行の前に hook の `.claude/hooks/guard.sh`（登録は `.claude/settings.json`）を通る。止めるのは、`master` の上での commit・push、local・stg 以外に向けた e2e のテスト（`@smoke` は通す）、セキュリティツールを `127.0.0.1` 以外に向けること、`git add -f` での `poc/targets/`・`poc/tools/`、`npx tsc`。コマンドの文字列を見るだけの「うっかり」を防ぐもので、本番の守りの正本は `WRITABLE_HOSTS` と `src/guard.ts` のまま。止める決まりを足す・変えるときは、`.claude/hooks/tests/guard.test.sh` に例も足す。

## コマンド

各プロジェクトのディレクトリで実行する。

```bash
npm install && npx playwright install chromium   # セットアップ

npm test                                         # 全テスト（ヘッドレス）
npm run test:ui                                  # UI モード
npm run report                                   # 直近の HTML レポート
npm run test:smoke                               # @smoke のみ（next-article-share-app のみ）
./scripts/check.sh                               # 静的チェック（next-article-share-app のみ）
npm run lint                                     # ESLint（Playwright の 2 つのプロジェクト）
npm run format                                   # Prettier で整形（format:check は確かめるだけ）
npm run typecheck                                # 型チェック（npx tsc は使わない）
npx markdownlint-cli2@0.25.0                     # Markdown のチェック（リポジトリのルートで。--fix で機械的に直せるものを直す）
git ls-files '*.sh' | xargs shellcheck           # シェルのスクリプトのチェック（リポジトリのルートで）
python3 -m unittest discover -s dashboards/tests   # dashboards のスクリプトのテスト（リポジトリのルートで。risk/tests・insights/security/tests も同じ）
node --test 'dashboards/tests/*.test.mjs'         # qa-decision の判定のテスト（リポジトリのルートで）
./scripts/run.sh <local|stg|prod>                # 環境を指定して実行（next-article-share-app のみ。prod は @smoke のみ）

npx playwright test tests/smoke/auth.spec.ts     # ファイル指定
npx playwright test -g "テスト名の一部"           # テスト名で絞り込み
npx playwright test --headed                     # ブラウザ表示
npx playwright test --debug                      # Inspector でステップ実行
npx playwright test --reporter=list              # 結果をターミナルに表示（既定の reporter は html）

BASE_URL=https://example.com/ npm test           # 接続先の切り替え
```

`playwright-next-article-share-app` の既定の接続先は `http://localhost:3000` なので、ローカル実行には別リポジトリのアプリ（docker compose + `npm run dev`）の起動が必要。

### 対象環境（next-article-share-app）

ホスティングは Vercel（ステージングと本番は別プロジェクト、DB は Neon のブランチで分離）。Cloud Run への移行も検討中のため、テストはホスティングに依存させず `BASE_URL` だけで切り替える。

| 環境 | URL | 流すテスト | コマンド例 |
| --- | --- | --- | --- |
| ローカル | `http://localhost:3000` | 全テスト | `npm test` |
| ステージング | `https://article-share-stg.vercel.app` | 全テスト（書き込みあり） | `BASE_URL=https://article-share-stg.vercel.app npm test` |
| 本番 | （未共有） | `@smoke` のみ | `BASE_URL=<本番> npm run test:smoke` |

- アプリ側の `.env` が Neon（ステージング / 本番の DB）を指している可能性がある。ユーザーの指示なしにアプリをローカル起動してテストを流さない。
- 本番に向けて書き込み系テストを流さない。書き込み系テストは `fixtures/index.ts` の `WRITABLE_HOSTS`（許可制）に無いホストでは自動でスキップされる。許可リストは `environments.json`（local / stg の URL）から作られる。`environments.json` にも許可リストにも本番ホストを足さない。
- デプロイ契機: アプリ側で `master` への push → ステージング（`deploy-staging.yml`）、GitHub Release の公開 → 本番（`deploy-prod.yml`）。

## 外部 E2E の設計（next-article-share-app）

詳細は `poc/next-article-share-app/poc-plan.md`。URL だけを前提にしたブラックボックステストで、同じテストをローカル → ステージング → 本番で流用する。

- アプリへの依存は URL・画面上の文言・`data-testid` のみ。アプリのコードの `import` やスキーマ参照はしない。
- テストデータは UI から作成・削除する。DB / Prisma には触らない（更新系は主に Server Actions で、外部から叩ける安定した API がほぼ無いため）。
- 本番では `@smoke` のみを流すため、`@smoke` には書き込みをするテストを入れない。タグは `{ tag: '@smoke' }` の形式で付ける。
- ステージング以降は DB を捨てられない。作成データには `e2e-` プレフィックスを付け、`afterEach` / fixture で必ず削除する。
- 対象外: パスワードリセット（Gmail）、画像アップロード（Cloudinary）、OAuth（GitHub / Google）。
- タイムアウトが長いのはサーバーレス環境（Vercel / Cloud Run）のコールドスタート対策。

poc-plan.md の「ディレクトリ構成（案）」は `poc/next-article-share-app/` 配下を想定しているが、実装は `e2e/playwright-next-article-share-app/` にある。実装済みなのは `@smoke` のシナリオ 1〜3（`tests/smoke/`）と、fixture を使うシナリオ 4・5（`tests/regression/`。どちらもケース ID ごとに分けた。シナリオ 4 は AUTH-004・007・008 と USR-006（`withdraw.spec.ts`）、シナリオ 5 は記事の CRUD として `article-crud.spec.ts` にある）。書き込み系テストは `fixtures/index.ts` の `test` を使う（`testUser` は後片付けで退会させ、記事も一緒に削除される）。書き込み系は許可したホスト（`WRITABLE_HOSTS`）でのみ動く。テストを流す GitHub Actions はステージング向けの手動実行（`.github/workflows/e2e-next-article-share-app.yml`、`workflow_dispatch`）のみ（PR では静的なチェックの `lint.yml` だけが流れる）。デプロイ後の自動起動と本番は未着手。

## セキュリティ PoC の安全境界

`poc/docs/` の RedAmon（API を外から攻撃）と promptfoo（LLM 入出力の評価）は、特定プロダクトの診断ではなくツール自体の評価が目的。現状と次アクションは `poc/docs/README.md` に集約されている。

- RedAmon の対象は自分が管理するローカルの練習用脆弱アプリのみ（VAmPI: 脆弱版 `127.0.0.1:18002` / 安全版 `127.0.0.1:18001`）。本番・ステージング・第三者・クラウド上の実環境には向けない。実システムの診断は書面での許可とスコープ合意を取った別フェーズでのみ行う。
- promptfoo の対象は自作の練習プロンプトのみ。実プロダクトのシステムプロンプトや社外秘データは使わない。生成した敵対的プロンプトは外部に送信しない。
- RedAmon は個人の Mac では要件未達のため、専用環境（ディスク 80GB+・Docker 28+・RAM 4GB+）が用意できるまで実行保留。promptfoo を先行する（作業ディレクトリ `poc/promptfoo/` は未作成）。
- RedAmon の採点は `poc/docs/vampi-known-vulns.md` を正解リストとする。#5, #8, #9 は安全版でも残る設計なので、安全版で指摘されても誤検知に数えない。
