#!/usr/bin/env bash
# 自动点掉 Chrome 153 的「要允许远程调试吗？」确认框。
#
# 背景：Chrome 153 起，用 `--remote-debugging-port` 启动会弹这个确认框
# （**WebUI 气泡**，渲染在浏览器窗口**内**，不是独立的 X 窗口
#   → xdotool 的 `search --name` 找不到它，只能用键盘）。
# 点「允许」后 Chrome 会把 `devtools.remote_debugging.user-enabled=true`
# 写进 profile 的 `Local State`；但 153 冷启动时仍会再问一次。
#
# 用法（Chrome 起来之后、采集之前跑一次）：
#   tools/chrome-allow-remote-debugging.sh
#
# 副作用：若对话框并不存在（已允许过），按键会落到当前页面上
#   —— Tab 切换焦点、Enter 可能触发页面上的按钮。
#   采集运行期间**不要**跑（会抢焦点）。
#
# ⚠️ 2026-11-02 实测修正：对话框的**初始焦点在「在"设置"中关闭」**
#   （第一个按钮），按 1 次 Tab 会落到「取消」—— 点了等于拒绝。
#   要按 **2 次** Tab 才到「允许」（最后一个按钮）。
set -euo pipefail

export DISPLAY="${DISPLAY:-:0}"

if ! command -v xdotool >/dev/null 2>&1; then
  echo '需要 xdotool（apt install xdotool）' >&2
  exit 1
fi

wid=$(xdotool search --name 'Google Chrome' | head -1)
if [ -z "$wid" ]; then
  echo '找不到 Chrome 窗口' >&2
  exit 1
fi

xdotool windowactivate --sync "$wid"
sleep 0.4
# 焦点序：「在"设置"中关闭」→「取消」→「允许」→ 按 2 次 Tab 到「允许」
xdotool key --clearmodifiers Tab
sleep 0.15
xdotool key --clearmodifiers Tab
sleep 0.2
xdotool key --clearmodifiers Return

echo '已发送 Tab Tab + Enter（对话框不在时按键会落到页面上）'
