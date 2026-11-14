#!/usr/bin/env bash
# 重跑原插件解包（wakaru 1.14.0）
#
# 用法：
#   tools/reverse/unpack.sh <原插件目录> <输出目录>
#
# 产出结构与 v1.33.3 归档基线对齐（已归档到仓库外）：
#   ~/translator-agent-recovery-archive/originals/recovery-v1.33.3/
#   <输出目录>/wakaru-unpack/<bundle>/          strict 解包（ESM 模块树）
#   <输出目录>/wakaru-unpack/<bundle>-entry-auto/  entry 聚合文件的启发式再拆分
#
# 依据：docs/delivery/SPEC.md §2「重跑一次 v1.34.3 的解包」。
set -euo pipefail

PLUGIN_DIR="${1:?用法: unpack.sh <原插件目录> <输出目录>}"
OUT_DIR="${2:?用法: unpack.sh <原插件目录> <输出目录>}"

UNPACK_ROOT="$OUT_DIR/wakaru-unpack"
mkdir -p "$UNPACK_ROOT"

# bundle 名 → 原插件文件名
declare -A BUNDLES=(
  [content_main]=content_main.js
  [options]=options.js
  [side_panel]=side-panel.js
  [popup]=popup.js
  [background]=background.js
  [offscreen]=offscreen.js
  [content_guard]=content_guard.js
)

for name in "${!BUNDLES[@]}"; do
  src="$PLUGIN_DIR/${BUNDLES[$name]}"
  [ -f "$src" ] || { echo "[skip] 缺少 ${BUNDLES[$name]}"; continue; }

  echo "=== strict: $name ==="
  wakaru --unpack=strict --provenance -o "$UNPACK_ROOT/$name" "$src" || {
    echo "[warn] strict 失败: $name"
    continue
  }

  # strict 未能拆开的聚合 entry → 启发式再拆分
  echo "=== auto: $name ==="
  wakaru --unpack=auto -o "$UNPACK_ROOT/$name-entry-auto" "$src" || {
    echo "[warn] auto 失败: $name"
  }
done

echo "=== 完成 ==="
du -sh "$UNPACK_ROOT"/*
