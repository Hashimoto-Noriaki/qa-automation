#!/usr/bin/env bash
# 直近の結果をベースラインにする。人が結果と差分を確かめてから実行し、baseline/ の差分をレビューして commit する。
#
#   ./scripts/approve-baseline.sh <環境>          # 例: stg
set -euo pipefail
cd "$(dirname "$0")/.."
env="${1:?環境名を指定してください（例: stg）}"
src="results/$env/latest"
[ -d "$src" ] || { echo "$src がありません。先に実行してください" >&2; exit 1; }
mkdir -p "baseline/$env"
for f in "$src"/*.baseline.json; do
  role=$(basename "$f" .baseline.json)
  cp "$f" "baseline/$env/$role.json"
  echo "baseline/$env/$role.json を更新"
done
git --no-pager diff --stat -- "baseline/$env" || true
