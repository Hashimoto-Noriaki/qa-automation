#!/usr/bin/env bash
# .claude/hooks/guard.sh のテスト。止めるべき例・通すべき例を流して、終了コードを確かめる。
#
#   .claude/hooks/tests/guard.test.sh
#
# 一時ディレクトリに master と作業用のブランチの git リポジトリを作り、cwd を切り替えて確かめる。
# environments.json はこのリポジトリのものを読む（CLAUDE_PROJECT_DIR）。ネットワークには接続しない。
set -uo pipefail

here=$(cd "$(dirname "$0")" && pwd)
guard="$here/../guard.sh"
root=$(cd "$here/../../.." && pwd)
export CLAUDE_PROJECT_DIR=$root

tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT

make_repo() {
  git init -q -b "$2" "$1"
  git -C "$1" -c user.name=t -c user.email=t@example.invalid commit -q --allow-empty -m init
}
make_repo "$tmp/on-master" master
make_repo "$tmp/on-branch" feat/x
mkdir -p "$tmp/on-branch/exploratory/next-article-share-app"

pass=0
fail=0

# check <期待: block|pass> <cwd> <コマンド>
check() {
  local want=$1 cwd=$2 cmd=$3 rc got
  jq -n --arg c "$cmd" --arg d "$cwd" '{tool_name: "Bash", tool_input: {command: $c}, cwd: $d}' |
    "$guard" >/dev/null 2>"$tmp/err"
  rc=$?
  case $rc in
    0) got=pass ;;
    2) got=block ;;
    *) got="error($rc)" ;;
  esac
  if [[ $got == "$want" ]]; then
    pass=$((pass + 1))
  else
    fail=$((fail + 1))
    echo "NG: 期待 $want / 実際 ${got}: ${cmd}（cwd: ${cwd#"$tmp"/}）"
    sed 's/^/    /' "$tmp/err"
  fi
}

M=$tmp/on-master
B=$tmp/on-branch
X=$tmp/on-branch/exploratory/next-article-share-app

# 1. master の上での commit・push
check block "$M" 'git commit -m "x"'
check block "$M" 'git add a && git commit -q -F -'
check block "$M" 'git push'
check block "$M" 'git -C . push origin HEAD'
check pass "$M" 'git switch -c feat/y && git commit -m "x"'
check pass "$M" 'git checkout -b feat/y && git commit -m "x"'
check pass "$M" 'git status && git log --oneline -3'
check pass "$M" 'git pull --ff-only'
check pass "$B" 'git commit -m "x"'
check pass "$B" 'git push -u origin feat/x'
check block "$B" 'git push origin master'
check block "$B" 'git push origin HEAD:master'
check pass "$B" 'git push origin feat/master-fix'

# 2. local・stg 以外に向けた e2e のテスト
check pass "$B" 'npm test'
check pass "$B" 'BASE_URL=http://localhost:3000 npx playwright test --reporter=list'
check pass "$B" 'BASE_URL=https://article-share-stg.vercel.app npm test'
check pass "$B" 'BASE_URL=https://article-share-stg.vercel.app/ npx playwright test -g "AUTH-001"'
check block "$B" 'BASE_URL=https://article-share.example.com npm test'
check block "$B" 'BASE_URL="https://article-share.example.com/" npx playwright test'
check block "$B" 'cd e2e/playwright-next-article-share-app && BASE_URL=https://prod.example.com npm run test:ui'
check pass "$B" 'BASE_URL=https://prod.example.com npm run test:smoke'
check pass "$B" 'BASE_URL=https://prod.example.com npx playwright test --grep @smoke'
check pass "$B" './scripts/run.sh prod'
check pass "$X" 'BASE_URL=https://prod.example.com npm run explore'
check pass "$B" 'cd exploratory/next-article-share-app && BASE_URL=https://prod.example.com npx playwright test'
check pass "$B" 'echo BASE_URL=https://prod.example.com'
check pass "$B" 'APP_URL=https://article-share-stg.vercel.app npx e2e test'
check block "$B" 'APP_URL=https://prod.example.com npx e2e test'

# 3. セキュリティツール
check pass "$B" 'nmap -p 18001-18002 127.0.0.1'
check pass "$B" 'sqlmap -u "http://127.0.0.1:18002/users/v1/login" --batch'
check pass "$B" 'nuclei -u http://localhost:18002 -t templates/cves.yaml'
check pass "$B" 'nmap --version'
check block "$B" 'nmap -sV article-share-stg.vercel.app'
check block "$B" 'sqlmap -u "https://example.com/login" --batch'
check block "$B" 'nuclei -u http://10.0.0.5:8080'
check block "$B" 'nuclei -u http://127.0.0.1:18002 -u https://example.com'
check pass "$B" 'grep -n nmap AGENTS.md'

# 4. git add -f で poc/targets・poc/tools
check block "$B" 'git add -f poc/targets/VAmPI'
check block "$B" 'git add --force poc/tools/redamon/README.md'
check pass "$B" 'git add poc/docs/README.md'
check pass "$B" 'git add -f dashboards/data/x.json'

# 5. npx tsc
check block "$B" 'npx tsc --noEmit'
check block "$B" 'cd e2e/playwright-next-article-share-app && npx --yes tsc'
check pass "$B" 'npm run typecheck'
check pass "$B" 'npx tsc-alias --version'

# ヒアドキュメントの中身はコマンドではないので見ない。ヒアドキュメントの外は見る
check pass "$B" "git add a && git commit -q -F - <<'EOF'
docs: git add -f での poc/targets の扱いを書く
EOF"
check pass "$B" "cat > notes.md <<EOF
BASE_URL=https://prod.example.com npm test
npx tsc --noEmit
EOF"
check pass "$B" "cat > notes.md <<-'END'
	nmap -sV example.com
	END"
check block "$B" "cat > notes.md <<'EOF'
example
EOF
npx tsc --noEmit"
check block "$M" "git commit -q -F - <<'EOF'
message
EOF"

# 入力の形が違うときは通す（Bash 以外・command が無い）
check pass "$B" ''

echo "guard.sh のテスト: OK $pass / NG $fail"
[[ $fail -eq 0 ]]
