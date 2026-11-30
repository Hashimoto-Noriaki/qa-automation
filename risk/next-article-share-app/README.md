# next-article-share-app のリスクベースドテスト

[next-article-share-app](https://github.com/Hashimoto-Noriaki/next-article-share-app)（画面のタイトルは「テックブログ共有アプリ」）の影響度リストと、そこから作るリスク優先度の表。
考え方は [`../docs/impact.md`](../docs/impact.md)（インパクト）と [`../docs/priority.md`](../docs/priority.md)（起きやすさ・リスク優先度）。

| ファイル | 中身 | 手で直すか |
|---|---|---|
| [`impact-list.tsv`](impact-list.tsv) | ② 仕様ベースの影響度リスト。点数・起きやすさ・関係するケース ID | 直す（直す前・確定する前に人の承認を得る） |
| [`priority-table.md`](priority-table.md) | 行ごと・ケースごとのリスク優先度、テストの穴、自動化の候補、見直しの一覧 | **直さない**（生成物） |

## 状態

- 2026-11-30 に AI が下書きした。**点数は未確定**（`impact.md` の「点数の下書きは AI にさせてよい。確定するのは人」）
- ① 実績ベースは保留。アプリの bug Issue が少ないため（目安 10 件で始める）。今ある不具合（app#485・#506・#527 など）は、起きやすさの根拠にだけ使っている

## 作り直し方

リポジトリのルートで実行する。

```bash
python3 risk/scripts/build-priority.py risk/next-article-share-app \
  --registry e2e/playwright-next-article-share-app/test-management \
  --ledger <台帳の「CSV で書き出す」で保存した CSV>
```

- `--ledger` を付けたときだけ、台帳の優先度との食い違い（見直しの一覧）が出る。CSV はリポジトリに入れない（正本は台帳）
- 総合ランク（SV0〜SV3）とリスク優先度（R1〜R4）は、TSV の点数から計算する。TSV には書かない
- 入力に誤り（点数の範囲外、引き上げたのに理由が無い、など）があれば止まる

## docs の読み替え

| docs の項目 | このアプリでは |
|---|---|
| 組織（テナント）・課金・顧客の窓口 | 無い。それに関わる壊れ方・引き上げは使わない |
| プロダクト | 1 つ（テックブログ共有アプリ）。横断の機能は「共通機能：認証」「共通機能：基盤」 |
| ロール | 未ログイン / 本人 / 他人の 3 つ。管理者は無い |
| 本番の smoke | `@smoke` タグ。書き込みなしで確かめられるものだけ |
| 起きやすさの「変更の多さ」 | アプリの `master` の直近 3 か月の commit 数（GitHub API の `commits?path=`）。数えた期間は TSV の根拠に書く |
| 画面一覧との突き合わせ | 自動の探索的テストの巡回結果（`exploratory/next-article-share-app/results/stg/`）。2026-11-29 の巡回で 8 画面 |
| テストの穴を埋める先 | 台帳にケースを足す → registry → `e2e/playwright-next-article-share-app/` |

## 外部 E2E では確かめられない行

外部 E2E の対象外（Gmail・Cloudinary・OAuth）に当たる行は、R1 でも外部 E2E では自動化しない。アプリ側のテストで担保されているかを確かめ、結果を TSV の「判断が必要」に書く。

- IMP-007（パスワードリセットのトークン）
- IMP-016（アップロード API の入力チェック）

セキュリティに関わる行は、症状と該当箇所だけを書き、悪用の手順は書かない（`impact.md` ①「コード調査で潜在リスクを探す」）。

## 見直すとき

`../docs/priority.md` 7 章のとおり。加えて、次のときは TSV を直して作り直す。

- アプリのリリースごと（起きやすさを付け直す）
- 台帳にケースを足した・ID を振り直したとき（ケースID の列）
- registry の状態が変わったとき（作り直すだけでよい）
