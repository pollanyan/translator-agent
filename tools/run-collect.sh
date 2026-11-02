#!/usr/bin/env bash
# 采集一条对比组（Chrome 接管模式）：
#   bash tools/run-collect.sh <page> <combo> [browser]
set -u
cd "$(dirname "$0")/.."
page="${1:?用法: run-collect.sh <page> <combo> [browser]}"
combo="${2:?用法: run-collect.sh <page> <combo> [browser]}"
browser="${3:-chrome}"
export FORCE=1
export ORIGINAL_PLUGIN_PATH=/tmp/original-plugin-1.34.4
exec node tests/comparison/run.ts \
  --browser="$browser" --page="$page" --combo="$combo" \
  --attach=http://127.0.0.1:9222 --no-report
