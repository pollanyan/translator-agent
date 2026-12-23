#!/usr/bin/env bash
# 单个 bundle 的解包：
#   1) strict —— 结构性解包（webpack/esbuild 模块树），遗留的聚合入口落到 entry.js
#   2) auto   —— 对 strict 遗留的 entry.js 做启发式再拆分（覆盖 scope-hoisted 代码）
#
# 用法: unpack-one.sh <bundle名> <原插件目录> <输出根目录>
#
# 注意：macOS 自带 /bin/bash 是 3.2，不支持关联数组（declare -A），
# 因此 bundle 映射用 case 函数实现，不依赖 bash 4+。
set -uo pipefail
name="$1"; PLUGIN_DIR="$2"; OUT_DIR="$3"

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

file="$(bundle_file "$name")" || exit 1
src="$PLUGIN_DIR/$file"
[ -f "$src" ] || { echo "[skip] 缺少 $file"; exit 0; }

root="$OUT_DIR/wakaru-unpack"
strict_dir="$root/$name"
auto_dir="$root/$name-entry-auto"

echo "=== strict: $name ==="
rm -rf "$strict_dir" "$auto_dir"
wakaru --unpack=strict --provenance -o "$strict_dir" "$src" || echo "[warn] strict 失败: $name"

# strict 未能拆开的聚合入口 → 启发式再拆分
leftover="$strict_dir/entry.js"
if [ -f "$leftover" ]; then
  echo "=== auto (on leftover entry.js): $name ==="
  wakaru --unpack=auto -o "$auto_dir" "$leftover" || echo "[warn] auto 失败: $name"
else
  echo "[info] 无遗留 entry.js，跳过 auto: $name"
fi
echo "=== done: $name ==="
