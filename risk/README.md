# リスクベースドテスト（risk）

「どこが壊れたら困るか」と「どこが壊れやすいか」から、テストの優先順位を決めるための置き場。
`e2e/`・`exploratory/`・`uat/` の「何から・どれだけ厚く・どこまで流すか」は、ここの結果を元に決める。

## 文書

| 文書 | 中身 |
|---|---|
| [docs/impact.md](docs/impact.md) | インパクトの評価（① 実績ベースのランキング / ② 仕様ベースの影響度リスト） |
| [docs/priority.md](docs/priority.md) | 起きやすさの採点、リスク優先度（R1〜R4）の決め方、テストの厚さと使い道 |

どちらも特定のアプリに依存しない。

## 流れ

```text
影響度リスト（インパクト：SV0〜SV3） × 起きやすさ（1〜4） → リスク優先度（R1〜R4）
  ↓
e2e/          何から自動化するか、本番の smoke に何を入れるか
exploratory/  どこをチャーターにするか
uat/          依頼票をどの順に流すか
台帳          ケースの優先度（P1〜P3）の見直し。リリースの判断は台帳の優先度で行う
```

## アプリ

| ディレクトリ | 対象 | 状態 |
|---|---|---|
| [`next-article-share-app/`](next-article-share-app/README.md) | [next-article-share-app](https://github.com/Hashimoto-Noriaki/next-article-share-app) | ② の影響度リスト（35 行）を AI が下書き。点数は未確定。① は障害の記録が少ないため保留 |

アプリを足すときは `<アプリ>/` を作り、次を置く。

- `README.md` — `docs/` の読み替え（そのアプリに無いもの、本番の smoke に当たるタグ、など）
- `impact-list.tsv` — ② の影響度リスト（起きやすさ・関係するケース ID の列を足す）。列は `scripts/build-priority.py` の `COLUMNS` に揃える
- `priority-table.md` — リスク優先度の表。`scripts/build-priority.py` で作る生成物。手で直さない

## スクリプト

| スクリプト | 中身 |
|---|---|
| [`scripts/build-priority.py`](scripts/build-priority.py) | `impact-list.tsv` から総合ランク・リスク優先度を計算し、テストの穴・自動化の候補・台帳との食い違いを出す。標準ライブラリだけ（Python 3.9+） |

テスト（[#111](https://github.com/Hashimoto-Noriaki/qa-automation/issues/111)）は `tests/` にあり、入力の例（`tests/fixtures/`）だけを読む。本物の `impact-list.tsv`・`priority-table.md` は読まない・書かない。リポジトリのルートで流す（PR では `.github/workflows/lint.yml` で流れる）。

```bash
python3 -m unittest discover -s risk/tests
```

`impact.md`・`priority.md` の決まり（基本ランク・表）を変えたら、スクリプトと同じ PR でテストの期待値も直す。

ケースの優先度の正本はテストケース台帳、自動化の状況の正本は `e2e/<プロジェクト>/test-management/<機能>/TEST_CASE_ID_REGISTRY.md`。ここには二重に持たず、台帳と食い違うケースは見直しの一覧に出す（`docs/priority.md` 4 章）。
