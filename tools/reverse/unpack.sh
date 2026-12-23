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
#
# 注意：macOS 自带 /bin/bash 是 3.2，不支持关联数组（declare -A），
# 因此 bundle 映射用 case 函数实现，不依赖 bash 4+。
set -euo pipefail

PLUGIN_DIR="${1:?用法: unpack.sh <原插件目录> <输出目录>}"
OUT_DIR="${2:?用法: unpack.sh <原插件目录> <输出目录>}"

UNPACK_ROOT="$OUT_DIR/wakaru-unpack"
mkdir -p "$UNPACK_ROOT"

# bundle 键 → 原插件文件名（含 v1.36.5 的 options_v2.js）
bundle_file() {
  case "$1" in
    content_main) echo content_main.js ;;
    options) echo options.js ;;
    options_v2) echo options_v2.js ;;
    side_panel) echo side-panel.js ;;
    popup) echo popup.js ;;
    background) echo background.js ;;
    offscreen) echo offscreen.js ;;
    content_guard) echo content_guard.js ;;
    *)
      echo "[error] 未知 bundle: $1" >&2
      return 1
      ;;
  esac
}

BUNDLE_NAMES=(
  content_main
  options
  options_v2
  side_panel
  popup
  background
  offscreen
  content_guard
)

for name in "${BUNDLE_NAMES[@]}"; do
  file="$(bundle_file "$name")"
  src="$PLUGIN_DIR/$file"
  [ -f "$src" ] || {
    echo "[skip] 缺少 $file"
    continue
  }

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
