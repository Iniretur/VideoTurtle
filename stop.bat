@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo Ostanavlivaem konteinery VideoTurtle i Ollama...
docker compose --profile ollama down
echo Gotovo! Vashi nastroiki v %USERPROFILE%\.videoturtle sohraneny.
pause
