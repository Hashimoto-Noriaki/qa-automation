# 自動の探索的テスト（next-article-share-app）

画面ごとのテストコードを書かず、ブラウザで画面を開いて押せるものを押し、辿り着いた画面とエラーを記録する。
方針は [../docs/guideline.md](../docs/guideline.md)。`e2e/playwright-next-article-share-app`（ケースごとの自動テスト）とは別の、独立した Playwright プロジェクト。

## 使い方

```bash
npm install && npx playwright install chromium

npm run typecheck && npm run lint && npm run format:check    # 静的チェック（アプリには接続しない）。selftest の前に流す
npm run selftest                                              # 安全装置の自己テストだけ（実環境にはアクセスしない）
BASE_URL=https://article-share-stg.vercel.app npm run explore # ステージングを巡回（先に自己テストが自動で流れる）
npm run approve -- stg                                        # 直近の結果をベースラインにする（人が確かめてから）
```

ESLint と Prettier の設定は `e2e/playwright-next-article-share-app` と共通（ルートの `lint/eslint.base.mjs` と `.prettierrc.json`）。
クローラーは画面ごとのテストではないので、`eslint.config.mjs` で `crawler: true` を渡し、作りに合わないルール（`$$eval`・固定待ち・条件分岐など）を外している。
型チェックは `npx tsc` ではなく `npm run typecheck`（理由は e2e の README の「check.sh のチェック内容」）。

結果は `results/<環境>/latest/<ロール>.md` と `permissions.md`（git 管理外）。
`npm run approve` は `results/<環境>/latest/*.baseline.json` をすべて `baseline/<環境>/` にコピーする
（`user.baseline.json` → `baseline/<環境>/user.json`、`permissions.baseline.json` → `baseline/<環境>/permissions.json`）。HTML レポート（`npm run report`）にも添付される。
高の検知があるとテストは失敗する。

## 今できること（第 1 段階）

| 観点（ガイドライン 2 章） | 状態 |
|---|---|
| 画面遷移 | リンクを URL として集め、ボタンを押して遷移を記録。ID は `:id` にまとめる |
| エラー検知 | HTTP 4xx/5xx、JS 例外、`console.error`、真っ白、読み込み中のまま、エラー文言（タイトル・見出し・alert だけを見る） |
| 遅さ | load までが 3 秒超で低、30 秒で表示が終わらなければ高 |
| 前回比較 | `baseline/<環境>/<ロール>.json` と比べ、消えた画面・遷移、新しい検知を出す |
| 権限 | 見つかった全画面を未ログイン・ログインで直接開いて表にする（`results/<環境>/latest/permissions.md`）。導線が無いのに開ける画面を権限漏れの候補（高）にする。未ログインでも開ける公開の画面は候補にせず低で残す。前回の表と比べて変わったセルを中で出す |
| イレギュラー操作・入力値・シナリオ・巡回予定の一覧 | 未着手 |

## 探索セッション（2 層目）

チャーターは [charters/](charters/)、探索ノートは [sessions/](sessions/) に置く（書式は各 `README.md`）。
今は書式だけで、人が手で探索した記録にも使える。AI がブラウザを操作する仕組みは未着手。

ロールは `anonymous`（未ログイン）と `user`（ログイン）。`user` は書き込み許可ホスト（local / stg）なら
`e2e-explore-...@example.com` の使い捨てユーザーを登録し、最後に退会させる。それ以外のホストでは
`EXPLORE_EMAIL` / `EXPLORE_PASSWORD` があるときだけ流す（AI はこれを入力しない）。

権限の表はログインのテストの最後に作る（使い捨てユーザーは退会させるため）。未ログインの導線は同じ実行の未ログインの
巡回結果から取るので、`-g` でログインのテストだけ流すと未ログインの判定はしない（表には出る）。

## 安全装置

巡回中のブラウザの通信はすべて `src/guard.ts` で判定する。

- POST / PUT / PATCH / DELETE を遮断（ログイン操作の間だけ例外）。Next.js の Server Actions も POST なので止まる
- 接続先以外のホストを遮断（足すときは `explore.config.ts` の `extraAllowedHosts`）
- `/logout` などの副作用のある GET を遮断、WebSocket・Service Worker を止める
- 「削除」「保存」などの文言のボタン、submit ボタン、文言の無いボタン（アイコンだけ）は押さない。confirm / alert は常にキャンセル
- 429 を受けたら `Retry-After`（無ければ 10 秒、最長 60 秒）待つ

`tests/guard-selftest.spec.ts` は罠を仕込んだダミーアプリ（`tests/trap-app.ts`）を巡回し、サーバーに書き込みが
1 件も届かないことと、どこからもリンクしていない `/hidden` が権限漏れの候補として出ることを確かめる。`crawl` プロジェクトはこれに依存しているので、自己テストが通らなければ実環境にアクセスしない。

安全装置が止めたせいで出たエラーは「安全装置起因」として別枠に出し、結論（高の有無）には数えない。
JS の例外は、通信失敗の文言で、かつ直前（300ms 以内）にまだ使っていない fetch / xhr の遮断があるときだけ安全装置起因にする
（遮断 1 件で説明できる例外は 1 件）。同じ操作の中で起きた本物の通信失敗まで別枠に入れないため。

本番ではログインの POST だけ許す（使い捨てユーザーは作らず、`EXPLORE_EMAIL` / `EXPLORE_PASSWORD` の既存アカウントを使う）。
