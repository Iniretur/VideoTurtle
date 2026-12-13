@echo off
chcp 65001 >nul
title VideoTurtle - Auto-Install, Update & Launch
cd /d "%~dp0"

echo ========================================================
echo   VideoTurtle - Avtoustanovka, obnovlenie i zapusk
echo ========================================================
echo.

REM Step 1: Check for updates OR bootstrap from GitHub Releases if only start.bat was downloaded
echo [1/4] Proverka versii i obnovlenii na GitHub Releases...
if exist "%~dp0auto-update.ps1" (
    powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0auto-update.ps1"
) else (
    powershell -NoProfile -ExecutionPolicy Bypass -Command "$ErrorActionPreference='Stop'; [Net.ServicePointManager]::SecurityProtocol=[Net.SecurityProtocolType]::Tls12; $rel=Invoke-RestMethod -Uri 'https://api.github.com/repos/Iniretur/VideoTurtle/releases/latest' -TimeoutSec 10 -Headers @{'User-Agent'='VideoTurtle-Bootstrapper'}; $asset=$rel.assets | Where-Object { $_.name -like 'VideoTurtle-*.zip' } | Select-Object -First 1; if ($asset) { Write-Host ('[!] Skachivaem VideoTurtle ' + $rel.tag_name + '...'); $tmp=Join-Path $env:TEMP $asset.name; Invoke-WebRequest -Uri $asset.browser_download_url -OutFile $tmp -UseBasicParsing; Expand-Archive -LiteralPath $tmp -DestinationPath '.' -Force; Remove-Item $tmp -Force; Write-Host '[OK] Fajly prilozheniya ustanovleny.' }"
)

echo.
where docker >nul 2>nul
if errorlevel 1 goto try_node

echo [2/4] Proverka Docker Desktop...
docker info >nul 2>nul
if errorlevel 1 goto docker_not_running

set "COMPOSE_PROFILE_ARG="
if /i "%~1"=="--ollama" set "COMPOSE_PROFILE_ARG=--profile ollama"

echo [3/4] Proverka konfliktov i zapusk Docker-konteinerov VideoTurtle...
if not "%COMPOSE_PROFILE_ARG%"=="" echo (Vklyucheny konteinery Ollama + Ollama UI na portu 3001)
docker rm -f videoturtle videoturtle-ollama videoturtle-ollama-ui >nul 2>nul
docker compose %COMPOSE_PROFILE_ARG% up -d --build
if errorlevel 1 goto docker_failed

echo [4/4] Ozhidanie gotovnosti http://localhost:3000 ...
timeout /t 3 /nobreak >nul
start "" "http://localhost:3000"
if not "%COMPOSE_PROFILE_ARG%"=="" start "" "http://localhost:3001"

echo.
echo [GOTOVO] VideoTurtle: http://localhost:3000
if not "%COMPOSE_PROFILE_ARG%"=="" echo [GOTOVO] Ollama UI:   http://localhost:3001
echo Nastroiki i istoriya hranyatsya v Docker volume "videoturtle_data" (ne sbrasyvayutsya).
echo Ostanovit mozhno knopkoi "Ostanovit" v interfeise ili cherez stop.bat.
echo.
pause
exit /b 0

:docker_not_running
echo [!] Docker Desktop ne zapushchen. Zapustite Docker Desktop ili ispolzuem Node.js...
goto try_node

:docker_failed
echo [OSHIBKA] Ne udalos zapustit Docker-konteiner.
pause
exit /b 1

:try_node
where node >nul 2>nul
if errorlevel 1 goto no_runtime

echo [2/4] Zapusk cherez lokalnyi Node.js...
if not exist "node_modules" (
    call npm install --omit=dev --no-audit --no-fund
    if errorlevel 1 goto node_failed
)
start "" cmd /c "timeout /t 2 /nobreak >nul & start http://localhost:3000"
node dist\server\index.js
pause
exit /b 0

:node_failed
echo [OSHIBKA] Sboi ustanovki Node.js zavisimostei.
pause
exit /b 1

:no_runtime
echo [OSHIBKA] Na kompyutere ne naiden ni zapushchennyi Docker Desktop, ni Node.js!
echo Ustanovite Docker Desktop: https://www.docker.com/products/docker-desktop/
pause
exit /b 1
