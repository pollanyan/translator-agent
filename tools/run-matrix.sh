#!/usr/bin/env bash
# 跑完整对比矩阵（Chrome 接管模式）：
#   bash tools/run-matrix.sh            # 全部 4 页 × 4 组合
#   bash tools/run-matrix.sh P1 C4      # 单组
set -u
cd "$(dirname "$0")/.."
export FORCE=1
export ORIGINAL_PLUGIN_PATH=/tmp/original-plugin-1.34.4
page="${1:-}"
combo="${2:-}"
extra=""
if [ -n "$page" ]; then extra="--page=$page"; fi
if [ -n "$combo" ]; then extra="$extra --combo=$combo"; fi
exec node tests/comparison/run.ts \
  --browser=chrome $extra \
  --attach=http://127.0.0.1:9222
