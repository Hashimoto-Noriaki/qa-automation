# maestro-line-official

エルメ（L Message）で運用する公式 LINE を、Android エミュレーター上の LINE アプリで [Maestro](https://maestro.dev/) から操作する E2E。
計画とチェックリストは [issue #46](https://github.com/Hashimoto-Noriaki/qa-automation/issues/46)。

> **状態: 枠だけ（フローは未作成）。** 下の「着手の条件」がそろうまで、フローを書かない・流さない。

## 着手の条件

- [x] テスト専用の LINE アカウント（エミュレーターにはこれだけを入れる）
- [ ] テスト用の公式アカウントを作り、エルメにつなぐ
- [ ] LINE とエルメの規約で、自動化ツールでのアプリ操作がどこまで認められているかを確認する

## 安全のルール

- 普段使いの LINE アカウントでエミュレーターにログインしない（端末の引き継ぎ扱いになり、スマホの LINE が使えなくなるおそれがある）
- 本番の公式アカウントに向けて流さない（友だち追加・タグ付け・メッセージがエルメの本番データに残り、友だち数・配信数の集計にも入る）
- 流す回数は少なくする（PoC の範囲）
- アカウント情報や電話番号はコミットしない（`.env` は `.gitignore` 済み）

## 構成

| パス | 内容 |
| --- | --- |
| `config.yaml` | Maestro のワークスペース設定（`flows/` 配下を流す） |
| `flows/` | フロー（YAML）。1 ファイル 1 ケース |
| `test-management/` | テストケースの運用ルールと registry |

## 環境

- Maestro 2.11.0 / Java 17 / Android エミュレーター / adb
- LINE を入れるには Play ストア付きのエミュレーター（システムイメージ `android-35/google_apis_playstore/x86_64`）が必要。数 GB 使うので、先にディスクを空ける
- LINE の appId は `jp.naver.line.android`。ログインはテスト用アカウントで手動で済ませておき、フローではログインしない

## コマンド

このディレクトリで実行する。

| コマンド | 内容 |
| --- | --- |
| `maestro test .` | `flows/` のフローをすべて実行 |
| `maestro test flows/<ファイル>.yaml` | フローを 1 本だけ実行 |
| `maestro test . --format junit --output report.xml` | JUnit 形式のレポートを出す |
| `maestro studio` | 画面の要素を見ながらコマンドを試す |
| `maestro hierarchy` | 今の画面の要素ツリーを出す（WebView が読めるかの確認にも使う） |
| `adb devices` | エミュレーターがつながっているか確認 |

## フローの書き方

- ファイル名は `<ケースID>-<内容>.yaml`、フロー名（`name:`）は `[ケースID] タイトル` にする
- 公式アカウントの名前などは直書きせず、`-e` で渡す（例: `maestro test -e OA_NAME=... flows/...`）

```yaml
appId: jp.naver.line.android
name: "[MSG-001] メッセージを送ると自動応答が返る"
---
- launchApp
# ...
```
