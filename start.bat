@echo off
chcp 65001 >nul
setlocal EnableDelayedExpansion
title VideoTurtle — Локальный сервер

cd /d "%~dp0"

echo ========================================================
echo   VideoTurtle — Помощник исследователя видеоконтента
echo ========================================================
echo.

where node >nul 2>nul
if %ERRORLEVEL% neq 0 (
    echo [ОШИБКА] На компьютере не найден Node.js!
    echo Пожалуйста, скачайте и установите Node.js ^(LTS версии 20 или новее^) с официального сайта:
    echo   https://nodejs.org/
    echo После установки перезапустите start.bat.
    echo.
    pause
    exit /b 1
)

if not exist "data" mkdir "data"

if exist "dist\server\index.js" (
    if not exist "node_modules" (
        echo [1/2] Первый запуск: устанавливаем необходимые библиотеки...
        call npm install --omit=dev --no-audit --no-fund
        if !ERRORLEVEL! neq 0 (
            echo [ОШИБКА] Не удалось установить зависимости npm. Проверьте подключение к интернету.
            pause
            exit /b 1
        )
    )
) else (
    if not exist "node_modules" (
        echo [1/3] Первый запуск из исходного кода: устанавливаем зависимости...
        call npm install --no-audit --no-fund
        if !ERRORLEVEL! neq 0 (
            echo [ОШИБКА] Не удалось установить зависимости npm.
            pause
            exit /b 1
        )
    )
    echo [2/3] Собираем производственную сборку приложения...
    call npm run build
    if !ERRORLEVEL! neq 0 (
        echo [ОШИБКА] Сборка приложения завершилась с ошибкой.
        pause
        exit /b 1
    )
)

for /f "usebackq tokens=*" %%p in (`node -e "try{const c=require('./data/config.json');console.log(c.port||3000)}catch{console.log(3000)}"`) do set APP_PORT=%%p
if "%APP_PORT%"=="" set APP_PORT=3000

echo Запускаем VideoTurtle и открываем http://localhost:%APP_PORT% в браузере...
echo ^(Не закрывайте это окно во время работы с приложением^)
echo.

start "" cmd /c "timeout /t 2 /nobreak >nul & start http://localhost:%APP_PORT%"
node dist/server/index.js

if %ERRORLEVEL% neq 0 (
    echo.
    echo Сервер остановлен с ошибкой. Проверьте сообщение выше.
    pause
)
