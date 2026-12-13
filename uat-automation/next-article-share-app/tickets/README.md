# tickets

依頼票（アプリの GitHub Issue）ごとのディレクトリ。`<YYYYMMDD>/<Issue 番号>/` に作る。日付は確認を始めた日。

```
tickets/20261220/527/
  README.md        _kit/templates/ticket-README.md を写して書く
  01-xxx.spec.ts   TC ごとの手順
  evidence/        証跡（git 管理外）
```

## spec の書き方

```ts
import { test, expect } from '../../../_kit/actor';
import { needsConfirmation, notExecutable, noteUnchecked, prepared } from '../../../_kit/verdict';
import { envName } from '../../../_kit/env';

// テスト名は「TC<番号>: 依頼票の TC 名」（依頼票の言葉のまま。言い換えない）
test('TC1: 他人の記事の編集画面が開かない', async ({ actor }) => {
  actor.setAccount({ role: '記事の投稿者ではない利用者' });
  const page = await actor.page();

  // 準備が効いているか（権限があれば開けること）を先に確かめる。崩れていたら「未実施（準備待ち）」
  await prepared('投稿者なら編集画面が開く', async () => { /* ... */ });

  await actor.goto('/articles/<id>/edit');
  await actor.shot('手順1_編集画面のURLを開いた');
  await expect(page.getByRole('heading', { name: '記事の編集' })).toHaveCount(0);
  await actor.shot('期待結果_編集画面が開かない');
  noteUnchecked('API を直接呼んだときの挙動（依頼票の対象外）');
});

test('TC2: 記事を投稿できる', async ({ actor }) => {
  if (envName() === 'prod') notExecutable('本番では書き込まない', 'AGENTS.md「本番に向けて書き込み系テストを流さない」');
  // ...
});
```

- すべての操作は `actor` を通す（`actor.goto` / `actor.click` / `actor.fill`）。`page` は確かめるとき（`expect`）に使う
- 画像は「手順の確認点」と「期待結果の確認点」ごとに `actor.shot('手順N_…')` / `actor.shot('期待結果_…')`
- spec を書く前に画面を実際に見る。そのときは状態を変える操作をしない（uat/docs/guideline.md 3 章）
