#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
PID_DIR="$ROOT_DIR/.runtime-pids"

for name in desktop mobile backend; do
  if [ -f "$PID_DIR/${name}.pid" ]; then
    PID="$(cat "$PID_DIR/${name}.pid")"
    if kill -0 "$PID" >/dev/null 2>&1; then
      kill "$PID" >/dev/null 2>&1 || true
      echo "[FieldTwin] 已停止 $name (PID $PID)"
    fi
    rm -f "$PID_DIR/${name}.pid"
  fi
done
echo "[FieldTwin] 全栈服务已清理完毕。"
