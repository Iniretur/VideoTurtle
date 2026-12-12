#!/usr/bin/env bash
set -e

cd "$(dirname "$0")"
export PATH="/opt/homebrew/bin:/usr/local/bin:$HOME/.nvm/current/bin:$PATH"

echo "========================================================"
echo "  VideoTurtle — Безопасное обновление версии"
echo "  (Все ваши ключи в папке data/ будут сохранены!)"
echo "========================================================"
echo ""

ZIP_PATH="${1:-}"
if [ -z "$ZIP_PATH" ]; then
  read -r -p "Перетащите скачанный архив VideoTurtle-vX.Y.Z.zip сюда и нажмите Enter: " ZIP_PATH
fi

# Strip surrounding quotes if Finder drag-and-drop added them
ZIP_PATH="${ZIP_PATH%\"}"
ZIP_PATH="${ZIP_PATH#\"}"
ZIP_PATH="${ZIP_PATH%\'}"
ZIP_PATH="${ZIP_PATH#\'}"

if [ ! -f "$ZIP_PATH" ]; then
  echo "[ОШИБКА] Архив '$ZIP_PATH' не найден."
  read -r -p "Нажмите Enter для выхода..."
  exit 1
fi

if [ -d "data" ]; then
  echo "[1/3] Создаём резервную копию ваших настроек (data_backup)..."
  rm -rf data_backup
  cp -R data data_backup
fi

echo "[2/3] Распаковываем новую версию..."
unzip -o "$ZIP_PATH" -d .

if [ -d "data_backup" ]; then
  mkdir -p data
  cp -R data_backup/. data/
  rm -rf data_backup
fi

chmod +x start.command update.command 2>/dev/null || true

echo "[3/3] Обновляем зависимости..."
npm install --omit=dev --no-audit --no-fund

echo ""
echo "[ГОТОВО] Обновление успешно установлено! Ваши ключи API и вход в Google сохранены."
echo "Теперь запустите приложение через start.command."
