@echo off
chcp 65001 >nul
title VideoTurtle - Auto-Update & Launch
cd /d "%~dp0"

echo ========================================================
echo   VideoTurtle - Avtoobnovlenie i zapusk
echo ========================================================
echo.

REM Safe persistent storage OUTSIDE the app folder so updates never reset config
set "VIDEOTURTLE_DATA_HOST=%USERPROFILE%\.videoturtle"
if not exist "%VIDEOTURTLE_DATA_HOST%" mkdir "%VIDEOTURTLE_DATA_HOST%"
if not exist "data" mkdir "data"

REM Migrate legacy ./data files into %USERPROFILE%\.videoturtle if not already there
for %%f in (config.json tokens.json history.json) do (
    if exist "data\%%f" (
        if not exist "%VIDEOTURTLE_DATA_HOST%\%%f" (
            copy "data\%%f" "%VIDEOTURTLE_DATA_HOST%\%%f" >nul
        )
    )
)

REM Step 1: Check GitHub Releases and auto-update to the latest version if available
echo [1/4] Proverka obnovlenii na GitHub Releases...
powershell -NoProfile -ExecutionPolicy Bypass -Command ^
  "$ErrorActionPreference='SilentlyContinue'; ^
   $localVer = (Get-Content 'package.json' -Raw | ConvertFrom-Json).version; ^
   $rel = Invoke-RestMethod -Uri 'https://api.github.com/repos/Iniretur/VideoTurtle/releases/latest' -TimeoutSec 5 -Headers @{'User-Agent'='VideoTurtle-Updater'}; ^
   if ($rel -and $rel.tag_name) { ^
     $remoteVer = $rel.tag_name.TrimStart('v'); ^
     if ([version]$remoteVer -gt [version]$localVer) { ^
       $asset = $rel.assets | Where-Object { $_.name -like 'VideoTurtle-*.zip' } | Select-Object -First 1; ^
       if ($asset) { ^
         Write-Host ('[!] Naidena novaya versiya v' + $remoteVer + ' (tekushchaya v' + $localVer + '). Skachivaem...'); ^
         $tmpZip = Join-Path $env:TEMP ('videoturtle-' + $remoteVer + '.zip'); ^
         Invoke-WebRequest -Uri $asset.browser_download_url -OutFile $tmpZip -UseBasicParsing; ^
         Expand-Archive -LiteralPath $tmpZip -DestinationPath '.' -Force; ^
         Remove-Item $tmpZip -Force; ^
         Write-Host ('[OK] Obnovleno do v' + $remoteVer + '! Vashi nastroiki v %USERPROFILE%\.videoturtle sohraneny.'); ^
       } ^
     } else { ^
       Write-Host ('[OK] Ustanovlena poslednyaya versiya v' + $localVer); ^
     } ^
   }"

echo.
where docker >nul 2>nul
if errorlevel 1 goto try_node

echo [2/4] Proverka Docker Desktop...
docker info >nul 2>nul
if errorlevel 1 goto docker_not_running

set "COMPOSE_PROFILE_ARG="
if /i "%~1"=="--ollama" set "COMPOSE_PROFILE_ARG=--profile ollama"
findstr /i /c:"\"aiProvider\": \"ollama\"" "%VIDEOTURTLE_DATA_HOST%\config.json" >nul 2>nul
if not errorlevel 1 set "COMPOSE_PROFILE_ARG=--profile ollama"

echo [3/4] Zapusk Docker-konteinerov VideoTurtle...
if not "%COMPOSE_PROFILE_ARG%"=="" echo (Vklyucheny konteinery Ollama + Ollama UI na portu 3001)
docker compose %COMPOSE_PROFILE_ARG% up -d --build
if errorlevel 1 goto docker_failed

echo [4/4] Ozhidanie gotovnosti http://localhost:3000 ...
timeout /t 3 /nobreak >nul
start "" "http://localhost:3000"
if not "%COMPOSE_PROFILE_ARG%"=="" start "" "http://localhost:3001"

echo.
echo [GOTOVO] VideoTurtle: http://localhost:3000
if not "%COMPOSE_PROFILE_ARG%"=="" echo [GOTOVO] Ollama UI:   http://localhost:3001
echo Papka nastroek (ne sbrasyvaetsya pri obnovlenii): %VIDEOTURTLE_DATA_HOST%
echo Ostanovit mozhno knopkoi «Ostanovit» v interfeise ili cherez stop.bat.
echo.
pause
exit /b 0

:docker_not_running
echo [!] Docker Desktop ne zapushchen. Probuem lokalnyi Node.js...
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
set "VIDEOTURTLE_DATA_DIR=%VIDEOTURTLE_DATA_HOST%"
start "" cmd /c "timeout /t 2 /nobreak >nul & start http://localhost:3000"
node dist\server\index.js
pause
exit /b 0

:node_failed
echo [OSHIBKA] Sboi ustanovki Node.js zavisimostei.
pause
exit /b 1

:no_runtime
echo [OSHIBKA] Ne naiden ni Docker Desktop, ni Node.js!
pause
exit /b 1
