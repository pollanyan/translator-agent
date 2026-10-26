#!/usr/bin/env bash
# 单个 bundle 的解包：
#   1) strict —— 结构性解包（webpack/esbuild 模块树），遗留的聚合入口落到 entry.js
#   2) auto   —— 对 strict 遗留的 entry.js 做启发式再拆分（覆盖 scope-hoisted 代码）
#
# 用法: unpack-one.sh <bundle名> <原插件目录> <输出根目录>
set -uo pipefail
name="$1"; PLUGIN_DIR="$2"; OUT_DIR="$3"
declare -A BUNDLES=(
  [content_main]=content_main.js
  [options]=options.js
  [side_panel]=side-panel.js
  [popup]=popup.js
  [background]=background.js
  [offscreen]=offscreen.js
  [content_guard]=content_guard.js
)
src="$PLUGIN_DIR/${BUNDLES[$name]}"
[ -f "$src" ] || { echo "[skip] 缺少 ${BUNDLES[$name]}"; exit 0; }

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
