@echo off
chcp 65001 >nul
title VideoTurtle - Auto-Install, Update and Launch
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
call :ensure_docker_running
if errorlevel 1 goto docker_not_running

set "COMPOSE_PROFILE_ARG="
if /i "%~1"=="--ollama" set "COMPOSE_PROFILE_ARG=--profile ollama"

echo [3/4] Proverka konfliktov i zapusk Docker-konteinerov VideoTurtle...
if not "%COMPOSE_PROFILE_ARG%"=="" echo (Vklyucheny konteinery Ollama + Ollama UI na portu 3001)
docker rm -f videoturtle videoturtle-ollama videoturtle-ollama-ui >nul 2>nul
docker compose %COMPOSE_PROFILE_ARG% up -d --build
if not errorlevel 1 goto launch_ready

echo.
echo [!] Obnaruzhen sboi Docker Desktop (vozmozhno read-only file system / WSL2).
echo [!] Vypolnyayu avtomaticheskoe vosstanovlenie (perezapusk WSL2 i Docker)...
taskkill /IM "Docker Desktop.exe" /F >nul 2>nul
wsl --shutdown >nul 2>nul
timeout /t 4 /nobreak >nul
call :ensure_docker_running
if errorlevel 1 goto docker_failed

docker rm -f videoturtle videoturtle-ollama videoturtle-ollama-ui >nul 2>nul
docker compose %COMPOSE_PROFILE_ARG% up -d --build
if not errorlevel 1 goto launch_ready

echo.
echo [!] Ochistka vremennyh failov sborki Docker (vashi nastroiki sohranyatsya)...
docker builder prune -f >nul 2>nul
docker system prune -f >nul 2>nul
docker rm -f videoturtle videoturtle-ollama videoturtle-ollama-ui >nul 2>nul
docker compose %COMPOSE_PROFILE_ARG% up -d --build
if errorlevel 1 goto docker_failed

:launch_ready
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

:ensure_docker_running
docker info >nul 2>nul
if not errorlevel 1 exit /b 0
set "DOCKER_EXE="
if exist "%ProgramFiles%\Docker\Docker\Docker Desktop.exe" set "DOCKER_EXE=%ProgramFiles%\Docker\Docker\Docker Desktop.exe"
if "%DOCKER_EXE%"=="" if exist "%LocalAppData%\Programs\Docker\Docker\Docker Desktop.exe" set "DOCKER_EXE=%LocalAppData%\Programs\Docker\Docker\Docker Desktop.exe"
if "%DOCKER_EXE%"=="" exit /b 1
echo [!] Zapuskayu Docker Desktop i zhdu gotovnosti (do 90 sek)...
start "" "%DOCKER_EXE%"
set /a DOCKER_WAIT=0
:wait_docker_loop
timeout /t 3 /nobreak >nul
docker info >nul 2>nul
if not errorlevel 1 exit /b 0
set /a DOCKER_WAIT+=1
if %DOCKER_WAIT% GEQ 30 exit /b 1
goto wait_docker_loop

:docker_not_running
echo [!] Docker Desktop ne zapushchen ili ne naiden. Probuyu zapustit cherez Node.js...
goto try_node

:docker_failed
echo.
echo [OSHIBKA] Ne udalos zapustit Docker-konteiner dazhe posle avtovosstanovleniya.
echo Proverte svobodnoe mesto na diske C: (nuzhno hotya by 5 GB) ili perezagruzite PK.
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
