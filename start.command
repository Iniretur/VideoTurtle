#!/usr/bin/env bash
set -e

cd "$(dirname "$0")"
export PATH="/opt/homebrew/bin:/usr/local/bin:$HOME/.nvm/current/bin:$PATH"

echo "========================================================"
echo "  VideoTurtle — Помощник исследователя видеоконтента"
echo "========================================================"
echo ""

mkdir -p data

# 1. Priority: Docker Desktop / Docker Engine
if command -v docker >/dev/null 2>&1 && docker info >/dev/null 2>&1; then
  echo "[Docker] Проверяем конфликты и запускаем VideoTurtle в Docker-контейнере..."
  docker rm -f videoturtle videoturtle-ollama videoturtle-ollama-ui >/dev/null 2>&1 || true
  docker compose up -d --build
  APP_URL="http://localhost:3000"
  echo ""
  echo "[ГОТОВО] VideoTurtle работает в контейнере: ${APP_URL}"
  if command -v open >/dev/null 2>&1; then
    open "${APP_URL}" >/dev/null 2>&1 || true
  elif command -v xdg-open >/dev/null 2>&1; then
    xdg-open "${APP_URL}" >/dev/null 2>&1 || true
  fi
  exit 0
fi

# 2. Fallback: local Node.js
if ! command -v node >/dev/null 2>&1; then
  echo "[ОШИБКА] Не найден ни запущенный Docker Desktop, ни Node.js!"
  echo "Установите Docker Desktop (https://www.docker.com/products/docker-desktop/) и запустите start.command снова."
  read -r -p "Нажмите Enter для выхода..."
  exit 1
fi

if [ -f "dist/server/index.js" ]; then
  if [ ! -d "node_modules" ]; then
    npm install --omit=dev --no-audit --no-fund
  fi
else
  if [ ! -d "node_modules" ]; then
    npm install --no-audit --no-fund
  fi
  npm run build
fi

APP_PORT=$(node -e "try{const fs=require('fs');const c=JSON.parse(fs.readFileSync('./data/config.json','utf8'));console.log(c.port||3000)}catch{console.log(3000)}")
APP_URL="http://localhost:${APP_PORT}"

(
  sleep 2
  if command -v open >/dev/null 2>&1; then
    open "${APP_URL}" >/dev/null 2>&1 || true
  elif command -v xdg-open >/dev/null 2>&1; then
    xdg-open "${APP_URL}" >/dev/null 2>&1 || true
  fi
) &

node dist/server/index.js
