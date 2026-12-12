@echo off
chcp 65001 >nul
title VideoTurtle - Zapusk
cd /d "%~dp0"

echo ========================================================
echo   VideoTurtle - Pomoshchnik issledovatelya kontenta
echo ========================================================
echo.

if not exist "data" mkdir "data"

where docker >nul 2>nul
if errorlevel 1 goto try_node

echo [1/3] Proverka Docker Desktop...
docker info >nul 2>nul
if errorlevel 1 goto docker_not_running

echo [2/3] Zapusk VideoTurtle v Docker-konteinere...
echo (Pri pervom zapuske sborka mozhet zanyat 1-2 minuty)
echo.
docker compose up -d --build
if errorlevel 1 goto docker_failed

echo.
echo [3/3] Ozhidanie gotovnosti servera http://localhost:3000 ...
timeout /t 3 /nobreak >nul
start "" "http://localhost:3000"

echo.
echo [GOTOVO] VideoTurtle zapushchen: http://localhost:3000
echo Vashi nastroiki sohranyayutsya v papke data\
echo Dlya ostanovki ispolzuite stop.bat
echo.
pause
exit /b 0

:docker_not_running
echo [!] Docker ustanovlen, no Docker Desktop seichas ne zapushchen.
echo     Probuem zapustit cherez lokalnyi Node.js...
echo.
goto try_node

:docker_failed
echo.
echo [OSHIBKA] Ne udalos zapustit Docker-konteiner.
echo Ubedites, chto Docker Desktop polnostyu zagruzilsya, i povtorite popytku.
echo.
pause
exit /b 1

:try_node
where node >nul 2>nul
if errorlevel 1 goto no_runtime

echo [1/3] Naiden Node.js. Proverka zavisimostei...
if exist "dist\server\index.js" goto check_prod_deps

if not exist "node_modules" (
    call npm install --no-audit --no-fund
    if errorlevel 1 goto node_failed
)
call npm run build
if errorlevel 1 goto node_failed
goto start_node

:check_prod_deps
if exist "node_modules" goto start_node
echo Ustanovka bibliotek npm...
call npm install --omit=dev --no-audit --no-fund
if errorlevel 1 goto node_failed

:start_node
set "APP_PORT=3000"
for /f "usebackq tokens=*" %%p in (`node -e "try{const c=require('./data/config.json');console.log(c.port||3000)}catch{console.log(3000)}"`) do set "APP_PORT=%%p"
if "%APP_PORT%"=="" set "APP_PORT=3000"

echo [2/3] Zapusk lokalnogo servera na http://localhost:%APP_PORT% ...
echo (Ne zakryvaite eto okno vo vremya raboty s programmoi)
echo.
start "" cmd /c "timeout /t 2 /nobreak >nul & start http://localhost:%APP_PORT%"
node dist\server\index.js

echo.
echo Server ostanovlen.
pause
exit /b 0

:node_failed
echo.
echo [OSHIBKA] Sboi pri ustanovke ili sborke Node.js.
pause
exit /b 1

:no_runtime
echo [OSHIBKA] Na kompyutere ne naiden ni zapushchennyi Docker Desktop, ni Node.js!
echo.
echo Ustanovite i zapustite Docker Desktop:
echo   https://www.docker.com/products/docker-desktop/
echo (ili ustanovite Node.js 20+: https://nodejs.org/)
echo.
pause
exit /b 1
