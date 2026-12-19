#!/usr/bin/env bash
# 启动「对比矩阵」用的独立 Chrome（Chrome 136+ 要求非默认 user-data-dir）。
#
# 用法（在**自己的终端**里跑，窗口会一直占着这个终端；关终端 = 关浏览器）：
#   bash tools/chrome-matrix-start.sh
#
# 为什么建议用户自己跑：WorkBuddy 的自动化会话结束时会回收它启动的后台进程，
# Chrome 会跟着退出；自己在终端跑的实例不受影响，可以一直留到采集结束。
#
# 起来之后：
#   CDP 端点 = http://[::1]:9222   （IPv4 127.0.0.1:9222 常被占用，端口实际绑 IPv6）
#   chrome://extensions → 开发者模式 →「加载未打包的扩展程序」两次：
#     <项目>/recovery-v1.36.5-unpack/original-1365
#     <项目>/dist
#   然后 node tools/chrome-matrix-setup.mjs 自检。
#
# 可用环境变量覆盖：
#   CHROME_PATH=/path/to/Chrome
#   CHROME_MATRIX_PROFILE=/path/to/profile

set -euo pipefail

CHROME_BIN="${CHROME_PATH:-/Applications/Google Chrome.app/Contents/MacOS/Google Chrome}"
PROFILE="${CHROME_MATRIX_PROFILE:-/tmp/chrome-matrix-profile}"

if [[ ! -x "$CHROME_BIN" ]]; then
  echo "✋ 找不到 Chrome：$CHROME_BIN（可用 CHROME_PATH 指定）" >&2
  exit 1
fi

echo "Chrome : $CHROME_BIN"
echo "Profile: $PROFILE"
echo "CDP    : http://[::1]:9222"
echo "（--no-sandbox / --disable-gpu 是 WorkBuddy 执行环境的沙箱限制所需；"
echo " 普通终端里若不需要可以自己去掉这两个参数）"

exec "$CHROME_BIN" \
  --remote-debugging-port=9222 \
  --remote-debugging-address=127.0.0.1 \
  --user-data-dir="$PROFILE" \
  --no-first-run \
  --no-default-browser-check \
  --no-sandbox \
  --disable-gpu
