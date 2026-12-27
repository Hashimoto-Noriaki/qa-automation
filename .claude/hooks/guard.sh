#!/usr/bin/env bash
# Claude Code の PreToolUse の hook（Bash）。決まりを破るコマンドを、実行する前に止める。
#
# 登録は .claude/settings.json。入力は標準入力の JSON（tool_input.command と cwd を使う）。
# 止めるときは理由を標準エラーに書いて終了コード 2（Claude に理由が返り、コマンドは流れない）。
#
# コマンドの文字列を見るだけの「うっかり」を防ぐシートベルトで、セキュリティの境界ではない。
# 本番の守りの正本は e2e の WRITABLE_HOSTS（fixtures/index.ts）と exploratory の src/guard.ts。
#
# 止めるもの:
#   1. master の上での git commit・git push、master への push（+master も）
#   2. local・stg（environments.json）以外に向けた e2e のテスト（@smoke だけは通す）。e2e.com の PoC の APP_URL も同じ
#   3. セキュリティツールを 127.0.0.1・localhost 以外に向けること
#   4. git add -f で poc/targets/・poc/tools/ を入れること
#   5. npx tsc（npm run typecheck を使う）
#
# 判定のしかた:
#   - ヒアドキュメントの中身（コミットのメッセージ・PR の本文など）はコマンドではないので見ない
#   - コマンドを && || ; | と改行で区切り、前から 1 つずつ判定する。cd で移った先・export した BASE_URL・
#     先に切ったブランチは、後ろのコマンドに引き継ぐ。例外（@smoke・exploratory）はそのコマンドだけに効く
#   - 引用符の中の ; なども区切りとして扱う（引用符までは解かない）
#
# jq が無いときは止めずに通すが、終了コード 1 で知らせる（hook のエラーとして表示される）。
# テストは .claude/hooks/tests/guard.test.sh（CI の shellcheck の job で流す）。
set -uo pipefail

root=${CLAUDE_PROJECT_DIR:-$(cd "$(dirname "$0")/../.." && pwd)}
jq_bin=${GUARD_JQ:-jq}

if ! command -v "$jq_bin" >/dev/null 2>&1; then
  echo "guard.sh: jq が無いので、決まりを確かめずに通しています（brew install jq で入れてください）" >&2
  exit 1
fi

input=$(cat)
cmd=$("$jq_bin" -r '.tool_input.command // empty' <<<"$input")
cwd=$("$jq_bin" -r '.cwd // empty' <<<"$input")
[[ -z $cmd ]] && exit 0
[[ -z $cwd ]] && cwd=$root

block() {
  echo "guard.sh が止めました: $1" >&2
  exit 2
}

# --- ヒアドキュメントの中身を外す ---------------------------------------------
# <<< はヒアストリングなので外さない。区切りの語は - を含めて最後まで読む（END-TEXT など）
cmd=$(awk '
  delim != "" { line = $0; sub(/^\t+/, "", line); if (line == delim) delim = ""; next }
  {
    print
    tmp = $0
    gsub(/<<</, "\001\001\001", tmp)
    if (match(tmp, /<<-?[[:space:]]*["\047]?[A-Za-z_][A-Za-z0-9_-]*["\047]?/)) {
      d = substr(tmp, RSTART, RLENGTH)
      sub(/^<<-?[[:space:]]*/, "", d)
      gsub(/["\047]/, "", d)
      delim = d
    }
  }
' <<<"$cmd")

# --- 許可するホスト（environments.json の local・stg） -----------------------
allowed_hosts="localhost 127.0.0.1"
envs="$root/e2e/playwright-next-article-share-app/environments.json"
if [[ -f $envs ]]; then
  allowed_hosts+=" $("$jq_bin" -r '.[]' "$envs" | sed -E 's#^[a-z]+://##; s#[:/].*$##' | tr '\n' ' ')"
fi

is_allowed_host() {
  local h
  for h in $allowed_hosts; do
    [[ $1 == "$h" ]] && return 0
  done
  return 1
}

unquote() {
  local s=${1//\"/}
  printf '%s' "${s//\'/}"
}

host_of() {
  sed -E 's#^[a-zA-Z]+://##; s#^[^@/]*@##; s#[:/?].*$##' <<<"$(unquote "$1")"
}

resolve_dir() {
  local d
  d=$(unquote "$1")
  case $d in
    /*) printf '%s' "$d" ;;
    \~ | \~/*) printf '%s' "$HOME${d#\~}" ;;
    *) printf '%s' "$cur_dir/$d" ;;
  esac
}

security_tool_re='^(nmap|sqlmap|nuclei|nikto|ffuf|gobuster|zap-cli|zap\.sh|zaproxy|redamon)$'
file_ext_re='\.(ya?ml|json|txt|xml|html?|sh|py|js|mjs|ts|md|csv|log|conf|cfg|ini|nse|lst)$'
master_ref_re='(^|:)\+?(refs/heads/)?master$'
runs_tests_re='(playwright[[:space:]]+test|npm[[:space:]]+(test|t|run[[:space:]]+test[^[:space:]]*)([[:space:]]|$)|scripts/run\.sh|npx[[:space:]]+e2e)'
smoke_re='(test:smoke|--grep[= ]+["'\'']?@smoke|scripts/run\.sh[[:space:]]+prod)'

# --- 区切りごとに判定する ------------------------------------------------------
cur_dir=$cwd
st_base=""
st_app=""
branch_created=false

segments=$(awk '{ gsub(/&&|\|\||;|\|/, "\n"); print }' <<<"$cmd")

while IFS= read -r seg; do
  # 先頭の ( { と末尾の ) } はサブシェル・グループなので外す
  seg=$(sed -E 's/^[[:space:]]*[({][[:space:]]*//; s/[[:space:]]*[)}][[:space:]]*$//' <<<"$seg")
  read -ra t <<<"$seg" || true
  n=${#t[@]}
  [[ $n -eq 0 ]] && continue

  # 先頭の変数の代入と、コマンドの前に付く語を読み飛ばす
  i=0
  inline_base=""
  inline_app=""
  while ((i < n)); do
    w=${t[i]}
    case $w in
      sudo | env | command | time | export | exec | nohup)
        i=$((i + 1))
        continue
        ;;
    esac
    if [[ $w =~ ^[A-Za-z_][A-Za-z0-9_]*= ]]; then
      case ${w%%=*} in
        BASE_URL) inline_base=${w#*=} ;;
        APP_URL) inline_app=${w#*=} ;;
      esac
      i=$((i + 1))
      continue
    fi
    break
  done

  # 代入だけ（export BASE_URL=... を含む）なら、後ろのコマンドに引き継ぐ
  if ((i >= n)); then
    [[ -n $inline_base ]] && st_base=$inline_base
    [[ -n $inline_app ]] && st_app=$inline_app
    continue
  fi
  cmd0=${t[i]}

  # cd: 移った先を後ろのコマンドに引き継ぐ
  if [[ $cmd0 == cd ]]; then
    ((i + 1 < n)) && cur_dir=$(resolve_dir "${t[i + 1]}")
    continue
  fi

  # 1・4: git
  if [[ $cmd0 == git ]]; then
    gdir=$cur_dir
    j=$((i + 1))
    while ((j < n)); do
      case ${t[j]} in
        -C)
          gdir=$(resolve_dir "${t[j + 1]:-.}")
          j=$((j + 2))
          ;;
        -c)
          j=$((j + 2))
          ;;
        -*)
          j=$((j + 1))
          ;;
        *) break ;;
      esac
    done
    sub=${t[j]:-}
    case $sub in
      switch | checkout)
        for ((k = j + 1; k < n; k++)); do
          case ${t[k]} in
            -c | -C | --create | --force-create | -b | -B) branch_created=true ;;
          esac
        done
        ;;
      commit | push)
        if ! $branch_created; then
          branch=$(git -C "$gdir" branch --show-current 2>/dev/null || true)
          if [[ $branch == master ]]; then
            block "master の上で commit・push しようとしています。先にブランチを切ってください（git switch -c <ブランチ>）"
          fi
        fi
        if [[ $sub == push ]]; then
          for ((k = j + 1; k < n; k++)); do
            tok=$(unquote "${t[k]}")
            [[ $tok == -* ]] && continue
            if [[ $tok =~ $master_ref_re ]]; then
              block "master に直接 push しようとしています。ブランチから PR を出してください"
            fi
          done
        fi
        ;;
      add)
        force=false
        poc=false
        for ((k = j + 1; k < n; k++)); do
          tok=$(unquote "${t[k]}")
          if [[ $tok == --force || $tok =~ ^-[a-zA-Z]*f[a-zA-Z]*$ ]]; then
            force=true
          fi
          if [[ $tok =~ (^|/)poc/(targets|tools)(/|$) ]]; then
            poc=true
          fi
        done
        if $force && $poc; then
          block "poc/targets/・poc/tools/ は clone した外部のコードの置き場で、リポジトリに取り込みません"
        fi
        ;;
    esac
    continue
  fi

  # 5: npx tsc
  if [[ $cmd0 == npx ]]; then
    j=$((i + 1))
    while ((j < n)) && [[ ${t[j]} == -* ]]; do
      j=$((j + 1))
    done
    if [[ ${t[j]:-} == tsc ]]; then
      block "npx tsc は使いません（typescript は ESLint 用に TypeScript 6 の互換パッケージを指しています）。npm run typecheck を使ってください"
    fi
  fi

  # 2: local・stg 以外に向けた e2e のテスト
  if [[ $seg =~ $runs_tests_re ]]; then
    base=${inline_base:-$st_base}
    app=${inline_app:-$st_app}
    # exploratory の巡回は本番でも読み取りだけで流してよい（AGENTS.md）。安全装置は src/guard.ts
    in_exploratory=false
    if [[ $cur_dir == */exploratory/* || $cur_dir == */exploratory || $seg =~ npm[[:space:]]+run[[:space:]]+(explore|selftest) ]]; then
      in_exploratory=true
    fi
    is_smoke=false
    [[ $seg =~ $smoke_re ]] && is_smoke=true

    if [[ -n $app ]]; then
      host=$(host_of "$app")
      if ! is_allowed_host "$host"; then
        block "APP_URL が local・stg 以外（${host}）です。e2e.com の PoC はステージングだけで流します（poc/web-e2e-dev/poc-plan.md）"
      fi
    fi
    if [[ -n $base ]] && ! $in_exploratory && ! $is_smoke; then
      host=$(host_of "$base")
      if ! is_allowed_host "$host"; then
        block "BASE_URL が local・stg 以外（${host}）です。本番に向けて流してよいのは @smoke だけです（npm run test:smoke か ./scripts/run.sh prod）"
      fi
    fi
  fi

  # 3: セキュリティツール。対象はこのコマンドの引数だけから拾う
  tool=false
  for ((k = i; k < n; k++)); do
    if [[ ${t[k]##*/} =~ $security_tool_re ]]; then
      tool=true
      break
    fi
  done
  if $tool; then
    for ((k = i + 1; k < n; k++)); do
      tok=$(unquote "${t[k]}")
      tok=${tok#*=}
      [[ -z $tok ]] && continue
      target=""
      if [[ $tok =~ ^[a-zA-Z]+:// || $tok =~ ^([0-9]{1,3}\.){3}[0-9]{1,3}(:[0-9]+)?$ ]]; then
        target=$tok
      elif [[ $tok =~ ^([a-zA-Z0-9-]+\.)+[a-zA-Z]{2,}(:[0-9]+)?$ && ! $tok =~ $file_ext_re ]]; then
        target=$tok
      fi
      [[ -z $target ]] && continue
      host=$(host_of "$target")
      case $host in
        127.0.0.1 | localhost | "") ;;
        *) block "セキュリティツールの対象が ${host} です。対象は自分が管理するローカルの練習用アプリ（127.0.0.1）だけです（AGENTS.md のセキュリティ PoC の安全境界）" ;;
      esac
    done
  fi
done <<<"$segments"

exit 0
