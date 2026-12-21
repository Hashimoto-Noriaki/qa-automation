# 本番の運用の設計（下書き）

next-article-share-app の本番に向けて、外部 E2E をどう流し、どう守り、落ちたらどうするかの設計。日々の手順は [runbook.md](./runbook.md) に書き、ここには決めごとと理由を書く。

- 状態: 下書き（2026-12-15 JST）。3 章の項目は決まったものから「決めたこと」に書き直し、runbook・AGENTS.md・[uat/README.md](../../../uat/README.md)・[test-management/README.md](../test-management/README.md) に反映する
- 関連: [#59](https://github.com/Hashimoto-Noriaki/qa-automation/issues/59)（本番で @smoke を初めて流す）・[#58](https://github.com/Hashimoto-Noriaki/qa-automation/issues/58)（ステージングへのデプロイ後に自動で流す）・[app#526](https://github.com/Hashimoto-Noriaki/next-article-share-app/issues/526)（ステージングのアクセス制限）・[#75](https://github.com/Hashimoto-Noriaki/qa-automation/issues/75)（ブロッカーとフリーズ）

## 1. 前提

- **本番はまだ無い**（2026-12-15 JST 時点）。アプリのリポジトリに GitHub Release は 0 件で、`deploy-prod.yml`（Deploy Production）は一度も動いていない。本番の Vercel プロジェクトも作っていない（[poc-plan.md](../../../poc/next-article-share-app/poc-plan.md) では `article-share-prod` の想定）
- 本番に出る流れは次のとおり（[uat/README.md](../../../uat/README.md)）
  1. `master` への push → ステージング（`deploy-staging.yml`）
  2. ステージングでのリリース前の確認（機能フリーズ → リグレッション → コードフリーズ → 受け入れ）
  3. 確認した commit を指定して GitHub Release を公開（`gh release create <タグ> --target <commit>`）→ 本番（`deploy-prod.yml`）
- 最初のリリースは、#75 で決めたフリーズの運用の練習も兼ねる。#59（本番で @smoke を初めて流す）はその直後に行う

## 2. 決めてあること

ほかの文書で決まっていることを集めたもの。正本はリンク先。

| 決めごと | 正本 |
| --- | --- |
| 本番では `@smoke` だけを流す。`./scripts/run.sh prod` が必ず `--grep @smoke` を付け、`-g` などの指定はエラーにする | [runbook.md](./runbook.md#守ること) |
| 本番ホストを `environments.json` と `WRITABLE_HOSTS` に足さない（書き込み系テストは本番では自動でスキップされる。ただし保険であって、運用で頼らない） | [AGENTS.md](../../../AGENTS.md) |
| 本番に書き込み系テストを流さない。`@smoke` に書き込みをするテストを入れない | [AGENTS.md](../../../AGENTS.md) |
| 本番の URL はリポジトリに書かない。手元では `.env` の `PROD_URL`、CI では Secrets で渡す | [`.env.example`](../.env.example)・[#59](https://github.com/Hashimoto-Noriaki/qa-automation/issues/59) |
| 本番で使い捨てユーザーを作らない。探索の巡回は、人が渡した既存アカウント（`EXPLORE_EMAIL` / `EXPLORE_PASSWORD`）でログインし、ログインの POST だけ許す | [exploratory/next-article-share-app/README.md](../../../exploratory/next-article-share-app/README.md) |
| ブロッカー（リリースを止める不具合）の基準と、`blocker` ラベル | [uat/docs/guideline.md](../../../uat/docs/guideline.md) 2 章・[uat/README.md](../../../uat/README.md) |

## 3. 決めること

### 3.1 本番の固定アカウントと固定記事（最初に決める）

**いまの状況**: 本番で流せる `@smoke` は、ログインしない 6 件（STC-001・002・004、AUTH-001〜003 の 6 ケース。`tests/smoke/` のテストも 6 件）だけ。台帳では本番も自動（`@smoke`）なのに、固定アカウントが無いためステージングでしか流していないケースが 8 件ある（各 registry の備考）。

| ケース | 要るもの | 備考 |
| --- | --- | --- |
| AUTH-007 ログイン | 固定アカウント | |
| AUTH-008 ログアウト | 固定アカウント | |
| AUTH-009 ログイン中に /login・/signup を開く | 固定アカウント | |
| ART-001 記事一覧 | 固定アカウント | 公開記事の件数は決まらないので、カードか「まだ記事がありません」で確かめる（今と同じ） |
| ART-002 記事の詳細 | 固定アカウント・固定記事 | |
| LIKE-003 自分の記事にはいいねできない | 固定アカウント・固定記事 | 固定記事は固定アカウントの投稿にする |
| NTF-003 通知パネル | 固定アカウント | 固定記事に実在の利用者がいいね・コメントすると通知が届くので、件数ではなく見出しで確かめる |
| CMT-005 コメント一覧 | 固定記事・他人のコメント 2 件 | 他人役の 2 つ目のアカウントが要る |

#### 選択肢

- **A. 固定アカウントを 1 つ作る（推奨）**: 上の 8 件のうち CMT-005 以外の 7 件を `@smoke` にできる。本番の `@smoke` が 6 件 → 13 件（6 + 7）になり、ログインして記事を読むという本番の主な流れを毎リリース確かめられる
- **B. 作らない**: 本番への書き込みはゼロのまま。本番の `@smoke` はログインしない 6 件だけで、ログイン後の画面は手で確かめるか、確かめない

#### A にする場合の決めごと（案）

- **作るのは人が 1 回だけ**: アカウントの登録と固定記事の投稿は、人が本番の画面から行う。自動テストからは登録も投稿もしない。どちらも本番への書き込みなので「本番で書き込まない」の例外とし、いつ・誰が・何を作ったかを記録する（記録の置き場は 3.7。4 章の 1 で一緒に決める）
- **見分けが付く名前にする**: 名前は `qa-` で始める（`e2e-` は使い捨てデータの印で、「本番に `e2e-` データがあれば運用ミス」という runbook の決まりと混ざるため使わない）。固定記事のタイトルにも QA 用と分かる文言を入れる。公開記事なので本番の利用者にも見える
- **渡し方**: メールアドレスは人が持っているアドレス（`+` のエイリアスなど）にし、リポジトリには書かない。手元は `.env`、CI は Secrets で、`PROD_E2E_EMAIL` / `PROD_E2E_PASSWORD` として渡す（決まったら [`.env.example`](../.env.example) と [setup.md](./setup.md) に足す）
- **探索の巡回と兼ねる**: `EXPLORE_EMAIL` / `EXPLORE_PASSWORD` にも同じアカウントを使う。どちらもログインして読むだけなので、状態を変えない。アカウントを増やさない方が、パスワードの管理と漏えい時の対応が少なくて済む
- **CMT-005 は当面ステージングだけにする**: 2 つ目のアカウントを作るほどの価値は無い。コメントの表示は、固定記事の詳細（ART-002）でコメント欄が出ることまでなら確かめられる
- **固定アカウントを退会させない**: 退会のテスト（USR-006）は書き込み系なので本番では `WRITABLE_HOSTS` で止まる。手で操作するときも固定アカウントでは退会・パスワードの変更をしない。パスワードを変えたら Secrets と `.env` も直す
- **状態が変わる前提で書く**: 実在の利用者が固定記事にいいね・コメントしうる。テストでは件数を固定しない（LIKE-003 はボタンが無効なことだけを見る、など）

### 3.2 本番の @smoke をいつ・どこから流すか

- **段階 1（最初の数回のリリース）**: Deploy Production の成功を人が確かめてから、手元で `./scripts/run.sh prod --reporter=list` を流す（runbook の「本番（リリース後）」のとおり）
- **段階 2**: このリポジトリのワークフローに本番のジョブを足す。`deploy-prod.yml` の成功後にアプリから `repository_dispatch` を送って起動する。仕組みは #58（ステージング）と同じにし、#58 が安定してから広げる。`PROD_URL` と固定アカウントは GitHub の environment（`production`）の Secrets に入れ、ステージングのジョブからは読めないようにする。environment には承認者と対象ブランチの制限も検討する。アプリから dispatch するトークン（PAT または GitHub App）は、このリポジトリへの書き込みだけに絞った最小権限にし、アプリ側の Secrets に置く。種類・権限・有効期限は段階 2 に進むときに決める
- 段階 2 に進む条件（案）: 手元から 2 回続けて passed で、#58 のステージングの自動実行が回っていること

### 3.3 初回（#59）で確かめること

最初の Release の直後に、固定アカウントなしの 6 件で行う。

- [ ] `@smoke` の 6 件だけが選ばれる（`--reporter=list` の件数）
- [ ] 書き込み系テストが選ばれない（`tests/regression/` が 1 件も出ない）
- [ ] 本番に `e2e-` で始まるデータができていない（記事一覧を目で見る）
- [ ] コールドスタートでもタイムアウトしない（Deploy Production の直後の 1 回目で見る。CI で流すとタイムアウトは 3 回までリトライされるので、passed だけでなく flaky が 0 件かも見る）
- [ ] 結果を記録する（日時・Release のタグ・commit・passed / failed）

### 3.4 本番の @smoke が落ちたとき

- 流し直す。2 回続けて落ちたら NG（[ガイドライン](../../../uat/docs/guideline.md)の決まり）。1 回目だけなら flaky として記録する
- ステージングで同じテストが通るか確かめる。本番だけで落ちるなら環境差（環境変数・DB・外部サービスの設定）を疑う（runbook の「失敗したとき」）
- ブロッカーの基準で判定する。ブロッカーなら本番を前の版に戻すか、直して出し直す
  - 戻し方の案: Vercel で前のデプロイに戻す（Instant Rollback）。**要確認**: 使っているプランで使えるか、DB のマイグレーションを含むリリースでも戻せるか（スキーマだけ先に進んでいると、前の版のアプリが動かない）
  - 判断と記録は開発者本人（一人で開発しているので、案と確定を分けて記録する。uat/README のとおり）

### 3.5 本番での手動確認と「本番で書き込まない」の食い違いを直す

- [runbook.md](./runbook.md#本番リリース後) の「本番（リリース後）」3 は「書き込みが必要なケースは固定テストアカウントで手で確認し、作ったデータはその場で削除する」としている
- [uat/README.md](../../../uat/README.md) は「本番での書き込み: しない。書き込みが要る TC は本番では実行不能にする」としている
- **案**: uat/README に揃え、本番では手でも書き込まない。書き込みの例外は 3.1 の固定アカウントと固定記事の作成（初回だけ・人が行う・記録する）だけにする。台帳で prod が `manual` の書き込みケース（AUTH-004・CMT-001 など）は、本番では流さないと台帳の運用（[test-management/README.md](../test-management/README.md)）に書く

### 3.6 ステージングのアクセス制限（app#526 の残り）

noindex は app PR #537 で済んだ。残りはアクセス制限で、外部 E2E と探索の巡回にも影響するのでここで決める。本番にはかけない。

- **選択肢**
  - **a. Vercel の Deployment Protection**: ステージングも `--prod` でデプロイしているので（アプリの `deploy-staging.yml`）、ステージングのプロジェクトでは本番扱いのドメインになる。そのドメインを守れるかはプランしだい（**要確認**）
  - **b. middleware で Basic 認証（推奨。a が使えなければ）**: 環境変数（例: `BASIC_AUTH_USER` / `BASIC_AUTH_PASSWORD`）があるときだけかける。ステージングのビルドだけで渡す（noindex の `ROBOTS_NOINDEX` と同じ形）
- **QA 側でやること（b の場合）**
  - `playwright.config.ts` に `httpCredentials` を足し、`STG_BASIC_USER` / `STG_BASIC_PASSWORD` があるときだけ使う（本番には送らない）
  - 探索の巡回（`exploratory/next-article-share-app`）も同じ認証情報を通す。`src/guard.ts` で止められないか確かめる
  - Actions の Secrets に足し、[setup.md](./setup.md) を直す

### 3.7 結果の記録と通知

- **記録**: 本番の `@smoke` の結果（日時・Release のタグ・commit・passed / failed・流していないもの）は、ガイドラインの「リリースごとの記録」に書く。3.1 の固定アカウントと固定記事を作った記録も同じ場所に書く。記録の置き場は uat/README の未決（TC をどこに書くか）と一緒に決める。**案**: アプリの GitHub Release の本文に「本番の確認」の節を足す（本番の版と結びつき、場所が増えない）
- **ダッシュボード**: Regression Result はステージングのリグレッション用（`--env stg`）。本番の `@smoke` は件数が少なく、Release の記録で足りるので、**案**: 当面は載せない
- **通知**: 段階 2 で CI にしたら、失敗は GitHub Actions の失敗通知（メール）で受ける。リリースの直後に見るので当面はこれで足りる

## 4. 最初のリリースまでの段取り（案）

1. この設計書の 3.1（固定アカウント）・3.5（食い違い）・3.7（記録の置き場）を決める。決まったら AGENTS.md・uat/README.md・test-management/README.md の「本番での書き込み」の記述に例外（固定アカウントと固定記事の作成）を書く
2. アプリ側で本番の Vercel プロジェクトと Neon の本番ブランチを用意する（アプリの作業）
3. 最初のリリース前の確認を行う（#75 のフリーズの練習。ステージングで全テスト → 受け入れ）
4. Release を公開 → Deploy Production → #59 を手元から流す（固定アカウントなしの 6 件）
5. 固定アカウントと固定記事を作って記録する → 3.1 の 7 件の `@smoke` 版を 1 件ずつ `tests/smoke/` に足し、本番で流す（既存の `tests/regression/` のテストは書き込みを含むものがあるので、タグを付け替えず、固定アカウントで読むだけの版を新規に書く。regression 側はステージング用に残す）
6. #58（ステージングの自動実行）→ 3.2 の段階 2（本番の自動実行）
7. app#526 のアクセス制限（3.6）。ステージングに外部の利用者がいないうちならいつでもよいが、6 の前に済ませると Secrets の追加が 1 回で済む
