#!/usr/bin/env bash
# テストを流す前の静的チェック。アプリには接続しない。
#
#   ./scripts/check.sh
#
# 1. 型チェック（TypeScript 7 の tsc --noEmit。npm run typecheck）
# 2. ESLint（await の付け忘れ・固定待ち・利用者にできない操作など。npm run lint。ルールは lint/eslint.base.mjs）
# 3. 書き方（Prettier。npm run format:check。直すのは npm run format）
# 4. .only の残り（Playwright の --forbid-only で判定）
# 5. @smoke のテストが書き込み系の fixture を使っていないか（本番で流すため）
# 6. テスト名が [ケースID] で始まっているか（ID 未採番のテストがあるため、今は警告のみ）
# -e は付けない（1 つのチェックが落ちても最後まで流して件数を出すため）。その分、cd の失敗はここで止める
set -uo pipefail

cd "$(dirname "$0")/.." || exit 1

errors=0
warnings=0

ok()     { echo "  OK   $1"; }
ng()     { echo "  NG   $1"; errors=$((errors + 1)); }
warn()   { echo "  WARN $1"; warnings=$((warnings + 1)); }
indent() { grep -v '^npm warn' | sed 's/^/       /'; }

tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT

echo "[1/6] 型チェック"
# npx tsc は使わない。typescript は ESLint 用に TypeScript 6 の互換パッケージを指しているため（package.json の typescript7 が本体）
if npm run -s typecheck >"$tmp/tsc.txt" 2>&1; then
  ok "型エラーなし"
else
  indent <"$tmp/tsc.txt"
  ng "型エラーがあります"
fi

echo "[2/6] ESLint"
if npm run -s lint >"$tmp/lint.txt" 2>&1; then
  ok "指摘なし"
else
  indent <"$tmp/lint.txt"
  ng "ESLint の指摘があります（わざとのものは、行ごとに理由を書いて無効にします）"
fi

echo "[3/6] 書き方（Prettier）"
if npm run -s format:check >"$tmp/format.txt" 2>&1; then
  ok "整形済み"
else
  indent <"$tmp/format.txt"
  ng "整形されていないファイルがあります（npm run format で直します）"
fi

echo "[4/6] .only の残り"
# --reporter を付けないと、設定の json reporter が --list でも動き、ダッシュボードの元データ（reports/results.json）を
# 「全件 skipped」の一覧で上書きする（#120）。list reporter はファイルを書かない
if npx playwright test --list --forbid-only --reporter=list >"$tmp/only.txt" 2>&1; then
  ok ".only なし"
else
  indent <"$tmp/only.txt"
  ng ".only が残っているか、テスト一覧を取得できませんでした（上の出力を確認してください）"
fi

# 5 と 6 はテスト一覧（JSON）を使う
list_ok=true
if ! npx playwright test --list --reporter=json >"$tmp/list.json" 2>"$tmp/list.err"; then
  list_ok=false
elif ! node scripts/lib/inspect-tests.js "$tmp/list.json" >"$tmp/inspect.txt" 2>"$tmp/list.err"; then
  list_ok=false
fi

echo "[5/6] @smoke のテストが書き込み系の fixture を使っていないか"
if ! $list_ok; then
  indent <"$tmp/list.err"
  ng "テスト一覧を調べられませんでした（上の出力を確認してください）"
elif grep -q '^SMOKE_NG ' "$tmp/inspect.txt"; then
  grep '^SMOKE_NG ' "$tmp/inspect.txt" | sed 's/^SMOKE_NG //' | indent
  ng "@smoke は本番でも流すため、fixtures ではなく @playwright/test から import してください"
else
  ok "書き込み系の fixture の使用なし"
fi

echo "[6/6] テスト名が [ケースID] で始まっているか"
if ! $list_ok; then
  ng "テスト一覧を調べられませんでした（5 の出力を確認してください）"
elif grep -q '^NO_ID ' "$tmp/inspect.txt"; then
  grep '^NO_ID ' "$tmp/inspect.txt" | sed 's/^NO_ID //' | indent
  warn "ケース ID の無いテストがあります（台帳で ID を振ってテスト名を [ID] タイトル にしてください）"
else
  ok "すべてのテスト名に ID あり"
fi

echo
echo "エラー: $errors / 警告: $warnings"
[[ $errors -eq 0 ]]
