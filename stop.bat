@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo Останавливаем контейнер VideoTurtle...
docker compose down
echo Готово! Ваши настройки в папке data\ сохранены.
pause
