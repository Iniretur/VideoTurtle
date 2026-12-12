#!/usr/bin/env bash
set -e

cd "$(dirname "$0")"

# Ensure Homebrew and common macOS Node paths are available when double-clicked from Finder
export PATH="/opt/homebrew/bin:/usr/local/bin:$HOME/.nvm/current/bin:$PATH"
if [ -s "$HOME/.nvm/nvm.sh" ]; then
  # shellcheck disable=SC1090
  . "$HOME/.nvm/nvm.sh" >/dev/null 2>&1 || true
fi

echo "========================================================"
echo "  VideoTurtle — Помощник исследователя видеоконтента"
echo "========================================================"
echo ""

if ! command -v node >/dev/null 2>&1; then
  echo "[ОШИБКА] На компьютере не найден Node.js!"
  echo "Пожалуйста, скачайте и установите Node.js (LTS 20+) с официального сайта:"
  echo "  https://nodejs.org/"
  echo ""
  read -r -p "Нажмите Enter для выхода..."
  exit 1
fi

mkdir -p data

if [ -f "dist/server/index.js" ]; then
  if [ ! -d "node_modules" ]; then
    echo "[1/2] Первый запуск: устанавливаем необходимые библиотеки..."
    npm install --omit=dev --no-audit --no-fund
  fi
else
  if [ ! -d "node_modules" ]; then
    echo "[1/3] Первый запуск из исходного кода: устанавливаем зависимости..."
    npm install --no-audit --no-fund
  fi
  echo "[2/3] Собираем производственную сборку приложения..."
  npm run build
fi

APP_PORT=$(node -e "try{const fs=require('fs');const c=JSON.parse(fs.readFileSync('./data/config.json','utf8'));console.log(c.port||3000)}catch{console.log(3000)}")
APP_URL="http://localhost:${APP_PORT}"

echo "Запускаем VideoTurtle и открываем ${APP_URL} в браузере..."
echo "(Не закрывайте это окно во время работы с приложением)"
echo ""

(
  sleep 2
  if command -v open >/dev/null 2>&1; then
    open "${APP_URL}" >/dev/null 2>&1 || true
  elif command -v xdg-open >/dev/null 2>&1; then
    xdg-open "${APP_URL}" >/dev/null 2>&1 || true
  fi
) &

node dist/server/index.js
