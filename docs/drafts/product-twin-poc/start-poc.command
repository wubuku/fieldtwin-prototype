#!/bin/bash
set -e
DIR="$(cd "$(dirname "$0")" && pwd)"

BACK_PORT="${PORT:-18701}"
FRONT_PORT="${FRONTEND_PORT:-18702}"

# Ensure common macOS Node paths are available when double-clicked from Finder
export PATH="/opt/homebrew/bin:/usr/local/bin:$HOME/.volta/bin:$PATH"
if [ -d "$HOME/.nvm/versions/node" ]; then
  LATEST_NVM="$(ls "$HOME/.nvm/versions/node" | sort -V | tail -n 1)"
  export PATH="$HOME/.nvm/versions/node/$LATEST_NVM/bin:$PATH"
fi

if ! command -v node >/dev/null 2>&1; then
  echo "❌ 未找到 Node.js，请先安装 Node.js >= 18 后重试。"
  exit 1
fi

# Pre-flight port conflict check
for p in "$BACK_PORT" "$FRONT_PORT"; do
  if lsof -nP -iTCP:"$p" -sTCP:LISTEN >/dev/null 2>&1; then
    echo "❌ 端口 $p 已被占用，请先释放或通过环境变量指定端口（如 PORT=18801 FRONTEND_PORT=18802）。"
    lsof -nP -iTCP:"$p" -sTCP:LISTEN
    exit 1
  fi
done

echo "=== 启动 FieldTwin Product Twin PoC（前后端分离）==="
echo "Node 版本: $(node -v)"
echo "后端 API:  localhost:$BACK_PORT"
echo "前端页面:  localhost:$FRONT_PORT"
echo "示例包路径: $DIR/sample-packages/"
echo "按 Ctrl+C 停止全部服务。"

PORT="$BACK_PORT" node "$DIR/backend/server.mjs" &
BACK_PID=$!
FRONTEND_PORT="$FRONT_PORT" node "$DIR/frontend/serve.mjs" &
FRONT_PID=$!

trap "kill $BACK_PID $FRONT_PID 2>/dev/null || true" EXIT INT TERM

sleep 1
if ! kill -0 "$BACK_PID" 2>/dev/null || ! kill -0 "$FRONT_PID" 2>/dev/null; then
  echo "❌ 服务启动失败，请查看上方日志。"
  exit 1
fi

open "http://localhost:$FRONT_PORT" 2>/dev/null || true
wait
