@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo Ostanavlivaem konteiner VideoTurtle...
docker compose down
echo Gotovo! Vashi nastroiki v papke data\ sohraneny.
pause
