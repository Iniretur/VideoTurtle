@echo off
chcp 65001 >nul
setlocal EnableDelayedExpansion
title VideoTurtle — Запуск

cd /d "%~dp0"

echo ========================================================
echo   VideoTurtle — Помощник исследователя видеоконтента
echo ========================================================
echo.

if not exist "data" mkdir "data"

:: 1. Приоритет: Docker Desktop (ничего не нужно устанавливать по отдельности)
where docker >nul 2>nul
if %ERRORLEVEL% equ 0 (
    docker info >nul 2>nul
    if !ERRORLEVEL! equ 0 (
        echo [Docker] Обнаружен запущенный Docker Desktop. Собираем и запускаем контейнер...
        docker compose up -d --build
        if !ERRORLEVEL! neq 0 (
            echo [ОШИБКА] Не удалось запустить Docker-контейнер. Проверьте Docker Desktop.
            pause
            exit /b 1
        )
        echo.
        echo [ГОТОВО] VideoTurtle запущен в Docker-контейнере: http://localhost:3000
        echo Данные и ключи сохраняются в папке data\ на вашем компьютере.
        echo Для остановки используйте stop.bat или Docker Desktop.
        start "" http://localhost:3000
        exit /b 0
    ) else (
        echo [Docker] Docker установлен, но Docker Desktop сейчас не запущен.
        echo Запустите Docker Desktop и повторите, либо мы попробуем запустить через Node.js...
        echo.
    )
)

:: 2. Резервный вариант: локальный Node.js
where node >nul 2>nul
if %ERRORLEVEL% neq 0 (
    echo [ОШИБКА] Не найден ни запущенный Docker Desktop, ни Node.js!
    echo Рекомендуемый способ для Windows: установите и запустите Docker Desktop:
    echo   https://www.docker.com/products/docker-desktop/
    echo После запуска Docker Desktop снова откройте start.bat.
    echo.
    pause
    exit /b 1
)

if exist "dist\server\index.js" (
    if not exist "node_modules" (
        echo [1/2] Первый запуск: устанавливаем зависимости...
        call npm install --omit=dev --no-audit --no-fund
    )
) else (
    if not exist "node_modules" (
        call npm install --no-audit --no-fund
    )
    call npm run build
)

for /f "usebackq tokens=*" %%p in (`node -e "try{const c=require('./data/config.json');console.log(c.port||3000)}catch{console.log(3000)}"`) do set APP_PORT=%%p
if "%APP_PORT%"=="" set APP_PORT=3000

echo Запускаем VideoTurtle локально: http://localhost:%APP_PORT%
start "" cmd /c "timeout /t 2 /nobreak >nul & start http://localhost:%APP_PORT%"
node dist/server/index.js
