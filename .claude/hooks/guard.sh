#!/usr/bin/env bash
# Claude Code の PreToolUse の hook（Bash）。決まりを破るコマンドを、実行する前に止める。
#
# 登録は .claude/settings.json。入力は標準入力の JSON（tool_input.command と cwd を使う）。
# 止めるときは理由を標準エラーに書いて終了コード 2（Claude に理由が返り、コマンドは流れない）。
#
# コマンドの文字列を正規表現で見るだけの「うっかり」を防ぐシートベルトで、セキュリティの境界ではない。
# 本番の守りの正本は e2e の WRITABLE_HOSTS（fixtures/index.ts）と exploratory の src/guard.ts。
#
# 止めるもの:
#   1. master の上での git commit・git push、master への push
#   2. local・stg（environments.json）以外に向けた e2e のテスト（@smoke だけは通す）。e2e.com の PoC の APP_URL も同じ
#   3. セキュリティツールを 127.0.0.1・localhost 以外に向けること
#   4. git add -f で poc/targets/・poc/tools/ を入れること
#   5. npx tsc（npm run typecheck を使う）
#
# テストは .claude/hooks/tests/guard.test.sh（CI の shellcheck の job で流す）。
set -uo pipefail

root=${CLAUDE_PROJECT_DIR:-$(cd "$(dirname "$0")/../.." && pwd)}

if ! command -v jq >/dev/null 2>&1; then
  echo "guard.sh: jq が無いので確かめずに通します（brew install jq）" >&2
  exit 0
fi

input=$(cat)
cmd=$(jq -r '.tool_input.command // empty' <<<"$input")
cwd=$(jq -r '.cwd // empty' <<<"$input")
[[ -z $cmd ]] && exit 0
[[ -z $cwd ]] && cwd=$root

# ヒアドキュメントの中身（コミットのメッセージ・PR の本文・書き出すファイルなど）はコマンドではないので、判定から外す。
# 中身に「BASE_URL=... npm test」や「git add -f poc/targets」の例を書いても止めないため
cmd=$(awk '
  delim != "" { if ($0 == delim || $0 ~ "^\t*" delim "$") delim = ""; next }
  {
    print
    if (match($0, /<<-?[[:space:]]*["\047]?[A-Za-z_][A-Za-z0-9_]*["\047]?/)) {
      d = substr($0, RSTART, RLENGTH)
      sub(/^<<-?[[:space:]]*/, "", d)
      gsub(/["\047]/, "", d)
      delim = d
    }
  }
' <<<"$cmd")

block() {
  echo "guard.sh が止めました: $1" >&2
  exit 2
}

# --- 1. master の上での commit・push ---------------------------------------
if grep -qE '(^|[;&|[:space:]])git([[:space:]]+-C[[:space:]]+[^[:space:]]+)?[[:space:]]+(commit|push)([[:space:]]|$)' <<<"$cmd"; then
  # 同じコマンドの中で先にブランチを切るなら通す（例: git switch -c feat/x && git commit）
  if ! grep -qE 'git[[:space:]]+(switch[[:space:]]+(-c|-C|--create)|checkout[[:space:]]+-[bB])[[:space:]]' <<<"$cmd"; then
    branch=$(git -C "$cwd" branch --show-current 2>/dev/null || true)
    if [[ $branch == master ]]; then
      block "master の上で commit・push しようとしています。先にブランチを切ってください（git switch -c <ブランチ>）"
    fi
  fi
  if grep -qE 'git([[:space:]]+-C[[:space:]]+[^[:space:]]+)?[[:space:]]+push[[:space:]].*([[:space:]]|:)(refs/heads/)?master([[:space:]]|$)' <<<"$cmd"; then
    block "master に直接 push しようとしています。ブランチから PR を出してください"
  fi
fi

# --- 2. local・stg 以外に向けた e2e のテスト ---------------------------------
allowed_hosts="localhost 127.0.0.1"
envs="$root/e2e/playwright-next-article-share-app/environments.json"
if [[ -f $envs ]]; then
  allowed_hosts+=" $(jq -r '.[]' "$envs" | sed -E 's#^[a-z]+://##; s#[:/].*$##' | tr '\n' ' ')"
fi

is_allowed_host() {
  local h
  for h in $allowed_hosts; do
    [[ $1 == "$h" ]] && return 0
  done
  return 1
}

host_of() {
  sed -E 's#^["'\'']?##; s#^[a-zA-Z]+://##; s#[:/"'\''].*$##' <<<"$1"
}

runs_playwright=false
if grep -qE '(playwright[[:space:]]+test|npm[[:space:]]+(test|run[[:space:]]+test[^[:space:]]*)|npm[[:space:]]+t([[:space:]]|$)|scripts/run\.sh|npx[[:space:]]+e2e)' <<<"$cmd"; then
  runs_playwright=true
fi

if $runs_playwright; then
  # exploratory の巡回は本番でも読み取りだけで流してよい（AGENTS.md）。安全装置は src/guard.ts
  in_exploratory=false
  if [[ $cwd == *"/exploratory/"* ]] || grep -qE 'exploratory/|npm[[:space:]]+run[[:space:]]+(explore|selftest)' <<<"$cmd"; then
    in_exploratory=true
  fi
  is_smoke=false
  if grep -qE 'test:smoke|--grep[= ]+["'\'']?@smoke|scripts/run\.sh[[:space:]]+prod' <<<"$cmd"; then
    is_smoke=true
  fi

  for var in BASE_URL APP_URL; do
    while read -r value; do
      [[ -z $value ]] && continue
      host=$(host_of "$value")
      is_allowed_host "$host" && continue
      if [[ $var == APP_URL ]]; then
        block "APP_URL が local・stg 以外（${host}）です。e2e.com の PoC はステージングだけで流します（poc/web-e2e-dev/poc-plan.md）"
      fi
      if ! $in_exploratory && ! $is_smoke; then
        block "BASE_URL が local・stg 以外（${host}）です。本番に向けて流してよいのは @smoke だけです（npm run test:smoke か ./scripts/run.sh prod）"
      fi
    done < <(grep -oE "(^|[[:space:]])$var=[^[:space:]]+" <<<"$cmd" | sed -E "s/^[[:space:]]*$var=//")
  done
fi

# --- 3. セキュリティツールを外に向ける ---------------------------------------
if grep -qiE '(^|[;&|/[:space:]])(nmap|sqlmap|nuclei|nikto|ffuf|gobuster|zap-cli|zap\.sh|zaproxy|redamon)([[:space:]]|$)' <<<"$cmd"; then
  while read -r target; do
    [[ -z $target ]] && continue
    host=$(host_of "$target")
    case $host in
      127.0.0.1 | localhost | "") ;;
      *) block "セキュリティツールの対象が $host です。対象は自分が管理するローカルの練習用アプリ（127.0.0.1）だけです（AGENTS.md のセキュリティ PoC の安全境界）" ;;
    esac
  # 対象を拾う: URL と IP はそのまま、裸のホスト名（example.com）は空白で区切られた語だけ。
  # ファイル名（templates/cves.yaml・targets.txt など）はホストに数えない
  done < <(
    grep -oE '[a-zA-Z]+://[^[:space:]"'\'']+' <<<"$cmd"
    grep -oE '([0-9]{1,3}\.){3}[0-9]{1,3}' <<<"$cmd"
    tr ' =' '\n' <<<"$cmd" | tr -d "\"'" |
      grep -E '^([a-zA-Z0-9-]+\.)+[a-zA-Z]{2,}(:[0-9]+)?$' |
      grep -vE '\.(ya?ml|json|txt|xml|html?|sh|py|js|mjs|ts|md|csv|log|conf|cfg|ini|nse|lst)$'
  )
fi

# --- 4. git add -f で poc/targets・poc/tools ---------------------------------
if grep -qE 'git[[:space:]]+add[[:space:]].*(-f|--force)' <<<"$cmd" && grep -qE 'poc/(targets|tools)' <<<"$cmd"; then
  block "poc/targets/・poc/tools/ は clone した外部のコードの置き場で、リポジトリに取り込みません"
fi

# --- 5. npx tsc ---------------------------------------------------------------
if grep -qE '(^|[;&|[:space:]])npx[[:space:]]+(--yes[[:space:]]+|-y[[:space:]]+)?tsc([[:space:]]|$)' <<<"$cmd"; then
  block "npx tsc は使いません（typescript は ESLint 用に TypeScript 6 の互換パッケージを指しています）。npm run typecheck を使ってください"
fi

exit 0
