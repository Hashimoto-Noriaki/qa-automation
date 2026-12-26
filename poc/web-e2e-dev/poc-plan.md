# PoC 計画: e2e（e2e.com）で next-article-share-app の外部 E2E を動かす

[e2e](https://e2e.com/)（GitHub: `e2e-inc/e2e`）で、next-article-share-app の外部 E2E を Web で動かせるかを小さく確かめる。チェックリストは [issue #125](https://github.com/Hashimoto-Noriaki/qa-automation/issues/125)。この文書はその詳細で、結果もここに追記する。

Playwright（`e2e/playwright-next-article-share-app`）と数値で比べるのは [#106](https://github.com/Hashimoto-Noriaki/qa-automation/issues/106)。この PoC は、その前に **このアプリ・この環境で使えるか** だけを見る。スマホの PoC は [`../mobile-e2e-dev/poc-plan.md`](../mobile-e2e-dev/poc-plan.md)（#101）。

## Web とモバイルの道具の分け方（2026-12-24 決定）

- **Web は Playwright のまま**。next-article-share-app の外部 E2E（`e2e/playwright-next-article-share-app`、54 本）は Playwright で書き続け、e2e には移さない
- **モバイル（ネイティブアプリ）は Playwright 以外**。Playwright はスマホ幅・モバイルブラウザのエミュレーションはできるが、LINE のようなアプリは操作できない。e2e（#101、[`../mobile-e2e-dev/poc-plan.md`](../mobile-e2e-dev/poc-plan.md)）と Maestro（#46）のどちらにするかは、それぞれの PoC の結果で決める（まだ決めていない）
- 理由: Web は Playwright に実績があり、No. 3〜5 で e2e の決定的な書き方に Playwright を上回る点が見つからなかった（決まりが厳しい・0.x・`@smoke` のガードを入れられない、など。下の「結果」）。e2e の「Web とモバイルを同じ書き方で書ける」利点は失うが、テストする相手が別のアプリなので、同じテストを使い回す場面がほとんど無い
- 分けても、次はそろえる: テスト名を `[ケースID] タイトル` にし、registry で自動化の状況を持つ・結果を機械が読める形（JSON）で出してダッシュボード（#23）に同じ形で載せる・安全のルール（本番に書き込まない・テスト用のアカウントだけ・AI に送る画面に気をつける）・ESLint と Prettier はルートの設定を使う

これに合わせて、#106 の問いは「Web を e2e に移すか」ではなく **「Web は Playwright のままで、e2e のエージェントの書き方（`agent.act` / `agent.assert`）を一部で使う価値があるか」** にする。比べ方（3 通り・測る項目・重み）は変えない。価値があれば、壊れやすい画面や意味の上の確認だけを e2e で書く使い分けを考える。

## e2e とは（Web の場合）

- Playwright の上で動く TypeScript のテストランナー。`@e2e-dev/web` が `playwright-core` を持つ
- 決定的な書き方（`test` / `app` / `browser` / `expect`）と、自然言語でゴールを書くエージェントの書き方（`agent.act` / `agent.assert`）を混ぜられる
- 通ったエージェントの操作はキャッシュ（`.e2e/cache/`）され、2 回目からはモデルを呼ばずに再生される
- モデルの接続先（gateway）は `vercel`・`openrouter`・`openai-compatible`・サブスクリプション（ChatGPT など）から選ぶ。`none` なら決定的なテストだけ

## 確かめること

| No. | 確かめること | 合格の目安 |
| --- | --- | --- |
| 1 | この Mac（Intel・Node.js 24.18）で `npx e2e init` からサンプルが動く | 動く |
| 2 | Playwright との関係。e2e が使う Playwright のバージョンと、`e2e/playwright-next-article-share-app` の 1.66.1（#105）がぶつからないか | 別のプロジェクトとして共存できる |
| 3 | (A) 決定的な書き方で、読み取りだけのケース（AUTH-001 など `@smoke` 相当）をステージングで通す | 通る |
| 4 | (A) で書き込みありのケースを 1 本（新規登録 → ログイン → 退会の後片付け）。fixture に当たる仕組みで、失敗しても後片付けが走るか | 後片付けが必ず走る |
| 5 | 書き込むテストを許可したホストでだけ動かす仕組み（`WRITABLE_HOSTS` に当たるもの）を作れるか | 本番の URL を渡すと書き込み系がスキップされる |
| 6 | (B) エージェントの書き方で、読み取りだけのケースを 1 本通す。2 回目がキャッシュの再生になり、モデルを呼ばないこと | 通る・2 回目は `agent.act` がモデルを呼ばない（`agent.assert` は毎回呼ぶ。下の注） |
| 7 | (B) の費用（初回・2 回目）と、画面がどこに送られるか | 数字を記録する |
| 8 | テスト名を `[ケースID] タイトル` にでき、結果を JSON などの機械が読める形で出せるか（registry・ダッシュボード #23・codefix #121 につなぐため） | 出せる |
| 9 | GitHub Actions でステージング向けに動かせるか（手動実行で 1 回） | 動く |
| 10 | 失敗したときに、トレース・録画・ログで原因を追えるか（わざと 1 本落とす） | 追える |

1 つずつ流して報告してから次に進む。

注: e2e のガイド（`npx e2e guide agent`、0.26.1）では、キャッシュされるのは `agent.act` の操作だけで、**`agent.assert`・`agent.waitFor`・`agent.extract` はキャッシュされず毎回モデルを呼ぶ**（`assert` は 1 回で最大 2 回）。issue の「2 回目はモデルを呼ばない」は `act` についての目安と読み替え、`assert` の 2 回目以降の費用は No. 7 で数える。

## 安全のルール

[#106](https://github.com/Hashimoto-Noriaki/qa-automation/issues/106) と同じ。

- **ステージングだけで流す**。本番には向けない
- 作るデータには `e2e-` を付け、後片付けで必ず消す（使い捨てユーザーは退会させる）
- **(B) では画面のスクリーンショットがモデルの提供元に送られる**。ステージングの使い捨てユーザーと `e2e-` のデータだけが映る状態で流す
- `e2e explore` は使わない（#106 で `guard.ts` を通せるかを確かめてから）
- API キーはコミットしない（`.env` は git 管理外。このディレクトリの `.gitignore` に入れた）
- 使用状況のテレメトリ（匿名。コマンド・バージョン・OS・実行の要約）は `E2E_TELEMETRY_DISABLED=1` で切って流す

## 決めること

- (B) で使うモデル（gateway）と、この PoC の費用の上限（No. 6 の前に決める）

## 置き場所と使い方

`poc/web-e2e-dev/` は独立した npm プロジェクト（`npx e2e init --yes --engine web --gateway none --skills none --mcp none --ci none` で作った）。ルートの `AGENTS.md` / `CLAUDE.md` に e2e のスキルの行を足させないため `--skills none` にした。

```bash
cd poc/web-e2e-dev
npm install
npx @e2e-dev/web install chromium
export E2E_TELEMETRY_DISABLED=1
APP_URL=https://article-share-stg.vercel.app npx e2e run
```

接続先は `APP_URL`（既定は `http://localhost:3000`）。Playwright の `BASE_URL` とは名前が違う。

## #106 の比較の計画

この PoC（#125）に合格したら、同じケースを 3 通り（Playwright・e2e の (A) 決定的な書き方・e2e の (B) エージェントの書き方）で書いて数値で比べ、(B) を一部で使う価値があるかを決める（上の「Web とモバイルの道具の分け方」）（[#106](https://github.com/Hashimoto-Noriaki/qa-automation/issues/106)）。好みで決めないよう、**ケース・測り方・重み・点数の出し方は測り始める前に確定する**。対象のケースと重みは 2026-12-24 に確定した（リスクベースドテストの考え方で、認証を中心に R1・R2 を優先する）。ほかは「（案）」のものを測り始める前に確定する。#125 で使えないと分かったら、この比較はしない。

### 対象のケース（2026-12-24 確定）

台帳の stg が auto のケースから、読み取りだけ・書き込みあり・権限・入力チェックが入るように選ぶ。#106 の候補をもとに、リスク優先度（[`risk/next-article-share-app/priority-table.md`](../../risk/next-article-share-app/priority-table.md)）の R1・R2 を増やした。Playwright 版はどれも実装済みで、それを比べる相手にする。

| No. | ケース ID | 種類 | リスク優先度 | Playwright 版 | 選んだ理由・注入との関係 |
| --- | --- | --- | --- | --- | --- |
| C1 | AUTH-001 | 読み取りだけ（`@smoke`） | R1 | `tests/smoke/auth.spec.ts` | 未ログインのリダイレクト |
| C2 | AUTH-002 | 読み取りだけ（`@smoke`） | R1 | `tests/smoke/auth.spec.ts` | ログイン画面の表示 |
| C3 | AUTH-003 | 読み取りだけ（`@smoke`） | R1 | `tests/smoke/auth.spec.ts` | 誤った認証情報のエラー。M2 の注入先 |
| C4 | AUTH-004 | 書き込みあり | R3 | `tests/regression/signup.spec.ts` | 新規登録。他のすべての書き込み系の前提（fixture）なので外せない |
| C5 | AUTH-007 | 書き込みあり | R1 | `tests/regression/login.spec.ts` | ログイン |
| C6 | AUTH-008 | 書き込みあり | R1 | `tests/regression/logout.spec.ts` | #106 の候補に足した。R1 の最上位（ログアウトしてもセッションが残る） |
| C7 | ART-003・005・006 | 書き込みあり | R2 | `tests/regression/article-crud.spec.ts` | 記事の CRUD（投稿・編集・削除）。1 本として数える |
| C8 | CMT-001 | 書き込みあり | R3 | `tests/regression/comment.spec.ts` | コメントの件数。M4 の注入先 |
| C9 | LIKE-001 | 書き込みあり | R4 | `tests/regression/like.spec.ts` | R4 だが、いいね済みが色とアイコンでしか出ない（`aria-pressed` が無い）画面で、`agent.assert` が効くかを見たい。M1 の注入先 |
| C10 | DRF-001 | 書き込みあり | R2 | `tests/regression/draft-save.spec.ts` | 下書きの内容が消えない（IMP-021）。M5 の注入先 |
| C11 | ART-008 | 権限 | R1 | `tests/regression/article-permission.spec.ts` | 他人の記事の編集（app#527）。M3 の注入先 |
| C12 | AUTH-005 | 入力チェック | R3 | `tests/regression/signup-validation.spec.ts` | 入力チェックの代表。M6 の注入先 |

12 本（#106 の候補の約 10 件に AUTH-008 を足した）。e2e 版のテスト名も `[ケースID] タイトル` にし、Playwright 版と同じ期待結果を確かめる。

### 測る項目（案）

| 項目 | 測り方 | 単位 |
| --- | --- | --- |
| 実装の手間 | 1 ケースを書き始めてから stg で初めて通るまでの時間（同じ人・同じ AI の補助で）。Playwright 版は実装済みなので、e2e の 2 つだけ測り、Playwright は git の履歴からの目安（参考値）にする | 分 / ケース |
| コードの量 | テスト本体と fixture・ヘルパーの行数（空行・コメントを除く） | 行 |
| 実行時間 | stg で全件を 10 回流した中央値と最大値（直列・リトライなし） | 秒 |
| 安定性 | 10 回 × 全件のうち、リトライなしで落ちた割合（flaky 率）。(B) は判定が揺れるので、各ケースを `--no-cache` で 3 回以上流した揺れも別に数える | % |
| 壊れにくさ | 下の「壊れにくさの注入」を 1 つずつ入れ、本来通るべきものが通った割合 | % |
| 見逃し | 下の「見逃しの注入」を 1 つずつ入れ、落ちて検出できた割合 | % |
| 費用 | (B) のモデルの費用。初回（`--no-cache`）と、キャッシュで再生した 2 回目以降に分ける。ドル建ては取った日のレートで円にし、レートも書く | 円 / 全件 1 回 |
| 失敗の調べやすさ | わざと落とした 3 件（No. 10 と同じやり方）で、原因が分かるまでの時間（トレース・ログ・録画の質） | 分 / 件 |

### 注入の内容（案）

3 つすべてに同じ内容で入れる。注入はブラウザの中（`page.addInitScript`・`page.route`）だけで行い、ステージングのアプリや DB には手を入れない。e2e で同じ注入ができるか（`browser` から Playwright のコンテキストを触れるか）は、#125 の No. 3 のときに確かめる。

壊れにくさの注入（どれを入れても、本来は通るべき）:

| No. | 注入 | 入れ方 |
| --- | --- | --- |
| R1 | `data-testid` をすべて外す | `addInitScript` の MutationObserver で属性を消す |
| R2 | ボタン・リンクの文言を同じ意味の別の言葉に変える（例: 「ログイン」→「サインイン」、「投稿する」→「公開する」） | 同上でテキストを置き換える |
| R3 | ヘッダーのナビ・フォームの要素の順番を入れ替える | 同上で子要素を並べ替える |
| R4 | 要素を余計な `div` で包み、クラス名を変える | 同上 |

見逃しの注入（どれを入れても、本来は落ちるべき）:

| No. | 注入 | 対象 | 入れ方 |
| --- | --- | --- | --- |
| M1 | いいねを押しても数が増えない | C9 | `addInitScript` で表示を元の数に戻す |
| M2 | 誤った認証情報でもエラーが出ない | C3 | 同上でエラーの文言を消す |
| M3 | 他人の記事の編集画面が 404 にならず、フォームが出る | C11 | `route` で 404 の応答を、自分の記事の編集画面の HTML に差し替える |
| M4 | コメントが一覧に出ず、件数だけ 1 になる | C8 | `addInitScript` でコメントの本文を消す |
| M5 | 下書きを開くと本文が空になっている | C10 | 同上で本文の入力欄を空にする |
| M6 | 入力チェックのエラーが出ない | C12 | 同上でエラーの文言を消す |

見逃しの比べ方で気をつけること（[エムスリーの実例](https://www.m3tech.blog/entry/e2e-prototype-development)、#106 のコメントより）:

- Playwright 側のアサーションの粒度を (B) とそろえる。Playwright を「1 件以上」のような粗い確認にすると、ツールの差ではなく書き方の差になる。今の Playwright 版で粒度が足りないものは、比べる前にそろえる（そろえたら registry の備考も直す）
- (B) の判定には、画面だけでなく操作中にエージェントが書いた要約も使われる。検出・見逃しのそれぞれで、何を根拠に判定したかをログから見る

### 重みと点数の出し方（重みは 2026-12-24 確定・点数の出し方は案）

重み（#106 の案のまま確定）: 安定性 25・見逃し 20・壊れにくさ 15・実行時間 10・実装の手間 10・費用 10・調べやすさ 5・コードの量 5（計 100）。

各項目を 0〜100 に直してから重みを掛けて足す。

- 割合の項目: 安定性は 100 − flaky 率、壊れにくさ・見逃しは割合をそのまま
- 小さいほどよい項目（実装の手間・コードの量・実行時間の中央値・費用・調べやすさ）: 3 つのうちいちばん小さい値 ÷ その値 × 100。費用は 2 回目以降の値を使い、0 円は 100 にする（初回の費用は表に書くが点数には入れない）

点数の差が 5 点未満なら同点とみなし、項目ごとの表を見て決める（使い分けも含めて）。

### e2e のプロジェクトの作り方

- PoC のあいだは `poc/web-e2e-dev/` で書く。(B) を一部で使うことになったら `e2e/e2e-next-article-share-app` に置く（#106 で決定）
- 移すときは、最初から ESLint（ルートの `lint/eslint.base.mjs`）・Prettier（ルートの `.prettierrc.json`）・型チェックを入れる（#109 の残り）。e2e が公式の ESLint の設定を出しているかも確かめる
- 書き込みの許可制（`WRITABLE_HOSTS` に当たるもの）は #125 の No. 5 で作り、比較でもそれを使う

### #106 で別に確かめること

- `e2e explore` に `guard.ts` を差し込めるか（探索的テストの 2 層目のツール選びの材料）。ステージングに向ける前に、自分で用意したローカルのページで POST・許可していないホスト・WebSocket・ダイアログが止まることを見る（`npm run selftest` と同じ観点）
- 結果は `insights/next-article-share-app/` からもリンクする

## 結果

### No. 1 `npx e2e init` からサンプルが動くか — できた（2026-12-24）

- `e2e` 0.26.1 / `@e2e-dev/web` 0.17.2 / `@e2e-dev/core` 0.26.1
- `e2e init --install` は npm 12.0.2 で `EALLOWSCRIPTS`（project-scoped の install で `--allow-scripts` が使えない）になり失敗した。雛形は作られるので、そのあと `npm install` を手で流せば入る（install スクリプトが必要なパッケージは無かった）
- `npx e2e doctor` は Node.js・設定を OK とし、ブラウザ未インストールだけ警告した。`npx @e2e-dev/web install chromium` で Chrome Headless Shell 159（playwright の chromium-headless-shell v1255）が入る
- サンプル（`tests/example.e2e.ts`: `/` を開いて `body` が見える）をステージングに向けて流し、通った。テスト 7.3 秒・全体 11.6 秒（コールドスタート込み）
- 結果は `.e2e/report.json`・`.e2e/timings.json`・`.e2e/results/` に出る（中身は No. 8 で見る）

### No. 2 Playwright 1.66.1 とぶつからないか — できた（2026-12-24）

- e2e（`@e2e-dev/web` 0.17.2）は `playwright-core` 1.65.1 を自分の依存として持つ。`e2e/playwright-next-article-share-app` は `@playwright/test` 1.66.1。それぞれのディレクトリの `node_modules` に入るので、バージョンはぶつからない（ルートに `package.json` もワークスペースも無いため、片方がもう片方に引き上げられることもない）
- ブラウザは同じ置き場（`~/Library/Caches/ms-playwright`）に、バージョンごとの別のディレクトリで入る（e2e は `chromium_headless_shell-1255`、Playwright 1.66 は `-1260`）。上書きし合わない。そのぶんディスクを使う（Chrome Headless Shell で約 107MB）
- e2e のサンプルを入れたあとで、Playwright の `@smoke` 6 本をステージングに流して全部通った（10.3 秒）。続けて e2e のサンプルも通った（3.0 秒）
- 注意: e2e と Playwright でブラウザのバージョンが 1 つ違う（Chromium のリビジョン 1255 と 1260）。#106 で実行時間・安定性を比べるときは、この差を結果に書く。e2e が Playwright 1.66 に上がったら、そろえて測り直すかを決める

### No. 3 (A) で読み取りだけのケースをステージングで通す — できた（2026-12-24）

- `tests/smoke/auth.e2e.ts` に AUTH-001〜003 を決定的な書き方（`app` / `screen` / `browser` / `expect`。`agent` は使わない）で書いた。Playwright 版（`tests/smoke/auth.spec.ts`）と同じ期待結果を、同じ文言・プレースホルダーで確かめている
- 1 回目から 3 本とも通った。続けて 3 回流しても全部通った（全体 4.8〜8.3 秒。Playwright の同じ 3 本は 2.9〜7.6 秒）
- 設定はコールドスタートを考えて Playwright 版にそろえた（`timeout: 60_000`・`assertionTimeout: 10_000`）。e2e の既定は 120 秒・5 秒
- タグは `{ tags: ['smoke'] }` で付け、`npx e2e run --tag smoke` で絞れる。`npx e2e list` でテスト名が `[ケースID] タイトル` のまま出る（No. 8 の前半）
- サンプル（`tests/example.e2e.ts`）は消した

Playwright との書き方の違い（#106 の「実装の手間」「壊れにくさ」に関係する）:

| 項目 | Playwright | e2e |
| --- | --- | --- |
| import | `@playwright/test` から `test`・`expect` | `test` は `@e2e-dev/web`（`browser` の型のため）、`expect` は `e2e` |
| ページ | `page` 1 つ | `app`（開く）・`screen`（探す・操作する）・`browser`（URL・ネットワークなど） |
| 開く | `page.goto('/x')` | `app.open('/x')` |
| URL の確認 | `expect(page).toHaveURL(...)` | `expect(browser).toHaveURL(...)` |
| クリック | `click()` | `tap()`（モバイルと共通の名前） |
| 文字の一致 | 既定は部分一致 | **既定で完全一致**（`exact: false` で部分一致）。そのため `getByRole('button', 'ログイン')` が「GitHub でログイン」などに当たらず、Playwright 版の `locator('button[type="submit"]').filter(...)` が要らなかった |
| 複数に当たったとき | 操作・確認でエラー（strict） | 同じ（`LOCATOR_AMBIGUOUS`） |

比べるときの注入（#106。`addInitScript`・`route`）は、e2e の `browser` に `browser.addInitScript`・`browser.route`・`browser.unroute` がある（`node_modules/e2e/docs/reference/web.mdx`）。実際に注入して効くかは #106 で確かめる。記事の削除の確認ダイアログ（No. 4 以降）は `browser.onDialog` で受ける見込み。

### No. 4 (A) で書き込みありのケースと後片付け — できた（2026-12-24）

- `tests/regression/login.e2e.ts` に AUTH-007（新規登録 → ログアウト → ログインし直す）を書き、ステージングで通った（1 本 10〜16 秒）
- fixture は `tests/fixtures.ts`（`test.extend`）。Playwright 版と同じく `testUser`（使い捨ての認証情報）と `loggedInUser`（登録してログイン済みにする）に分けた。`use` のあとに書いた後片付け（ログインできたら退会）は、テストが失敗しても走る
- 操作は `tests/helpers/auth.ts` に、Playwright 版の `helpers/auth.ts` と同じ手順で書いた
- **失敗しても後片付けが走るか**: 登録したあとでわざと落とすテストを 2 本（`expect` の失敗・例外）流した。2 本とも落ち、そのあと同じ認証情報でログインを試すとエラーになった（退会済み）。成功した AUTH-007 も後片付けの手順（`afterEach`）が全部 passed。わざと落とすテストは確かめたあとで消した（コミットしていない）
- データ: ステージングに作ったユーザーはすべて退会済み

Playwright と違ったところ:

| 項目 | Playwright | e2e | 対応 |
| --- | --- | --- | --- |
| 後片付けのセッション | `browser.newContext()` で新しいコンテキストを作る | `browser` にコンテキストを作る API が無い | 同じブラウザで `browser.clearCookies()` してからログインし直す |
| 2 つの待ちを競わせる（ログインの成功か失敗か） | `Promise.race` で書ける | `Promise.race` だと、負けた方の待ちが残って `STEP_NOT_AWAITED` で落ちる（すべての手順を `await` しきる決まり） | `loggedIn.or(rejected).waitFor()` で 1 つの待ちにし、どちらかを `isVisible()` で見る |
| URL を関数で待つ | `waitForURL((url) => ...)` | 関数は受け付けない（`INVALID_ARGUMENT`） | 正規表現で待つ（例: `/^(?!.*\/settings).*$/`） |
| ダイアログ | `page.once('dialog', ...)` | `browser.onDialog('accept')`（解除の関数が返る） | そのまま置き換えられた |
| `@smoke` のテストで書き込み系の fixture を使わせない | fixture の中で `testInfo.tags` を見て例外にする | fixture からテストのタグを読む API が見当たらない | 入れていない。本番は `--tag smoke` だけを流し、さらに下の許可制でスキップされるので、書き込みは起きない |

### No. 5 書き込みの許可制（`WRITABLE_HOSTS` に当たるもの） — できた（2026-12-24）

- `tests/fixtures.ts` の `testUser` で、`app.baseUrl` のホストが許可リストに無ければ `test.skip(...)` する。許可リストは Playwright のプロジェクトの `environments.json`（local / stg）から作り、二重に持たない（`127.0.0.1` も許可）
- 本番の代わりに `APP_URL=https://example.com` で流した。AUTH-007 はスキップされ（理由: 「example.com は書き込み許可リスト（tests/fixtures.ts）に無いため…」）、記録された手順は 0 件（画面を 1 つも開いていない）。後片付けも走らない（`use` の前でスキップするため）。終了コードは 0
- 本番の URL は使っていない（本番には向けない決まりのため）
