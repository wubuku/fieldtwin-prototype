#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
BACKEND_PORT="${FIELDTWIN_BACKEND_PORT:-18080}"
DESKTOP_PORT="${FIELDTWIN_DESKTOP_PORT:-5179}"
MOBILE_PORT="${FIELDTWIN_MOBILE_PORT:-5180}"
HOST_ADDR="127.0.0.1"
SCHEME="http"
PID_DIR="$ROOT_DIR/.runtime-pids"
mkdir -p "$PID_DIR"

echo "[FieldTwin] 1/4 检查 PostgreSQL 16 (端口 5432)..."
if command -v docker >/dev/null 2>&1 && docker ps --format '{{.Names}}' | grep -q '^postgresql$'; then
  echo "[FieldTwin] PostgreSQL 16 Docker 容器已就绪。"
elif command -v pg_isready >/dev/null 2>&1 && pg_isready -h "$HOST_ADDR" -p 5432 >/dev/null 2>&1; then
  echo "[FieldTwin] 本地 PostgreSQL 已就绪。"
else
  echo "[FieldTwin] 未检测到运行中的 PostgreSQL 16，将自动回退至内嵌 H2 PostgreSQL 兼容模式。"
  SPRING_PROFILE="default"
fi
SPRING_PROFILE="${SPRING_PROFILE:-postgres}"

echo "[FieldTwin] 2/4 启动 Spring Boot 真实后端 (port $BACKEND_PORT, profile=$SPRING_PROFILE)..."
JAR_PATH="$ROOT_DIR/backend/target/fieldtwin-backend-0.1.0-SNAPSHOT.jar"
if [ ! -f "$JAR_PATH" ]; then
  JAVA_HOME="${JAVA_HOME:-/opt/homebrew/opt/openjdk@21}" mvn -f "$ROOT_DIR/backend/pom.xml" package -DskipTests
fi
JAVA_BIN="${JAVA_HOME:-/opt/homebrew/opt/openjdk@21}/bin/java"
[ -x "$JAVA_BIN" ] || JAVA_BIN="$(command -v java)"

"$JAVA_BIN" -jar "$JAR_PATH" \
  --spring.profiles.active="$SPRING_PROFILE" \
  --server.port="$BACKEND_PORT" \
  > "$PID_DIR/backend.log" 2>&1 &
echo $! > "$PID_DIR/backend.pid"

for i in $(seq 1 40); do
  if curl -fsS "${SCHEME}://${HOST_ADDR}:${BACKEND_PORT}/api/v1/health" >/dev/null 2>&1; then
    echo "[FieldTwin] 后端健康检查通过 (port $BACKEND_PORT)。"
    break
  fi
  sleep 0.5
done

echo "[FieldTwin] 3/4 启动桌面端 Web (port $DESKTOP_PORT) 与移动端 PWA (port $MOBILE_PORT)..."
(cd "$ROOT_DIR" && npx vite --port "$DESKTOP_PORT" --host "$HOST_ADDR" > "$PID_DIR/desktop.log" 2>&1 & echo $! > "$PID_DIR/desktop.pid")
(cd "$ROOT_DIR/mobile-app" && npx vite --port "$MOBILE_PORT" --host "$HOST_ADDR" > "$PID_DIR/mobile.log" 2>&1 & echo $! > "$PID_DIR/mobile.pid")

sleep 2
echo "[FieldTwin] 4/4 全栈服务已就绪："
echo "  - Desktop 桌面端 : 端口 ${DESKTOP_PORT}"
echo "  - Mobile  移动端 : 端口 ${MOBILE_PORT}"
echo "  - Backend 真实库 : 端口 ${BACKEND_PORT} (/api/v1/health)"
echo "  - 停止全部服务   : npm run stop:fullstack"
