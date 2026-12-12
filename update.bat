@echo off
chcp 65001 >nul
setlocal EnableDelayedExpansion
title VideoTurtle — Безопасное обновление

cd /d "%~dp0"

echo ========================================================
echo   VideoTurtle — Безопасное обновление версии
echo   ^(Все ваши ключи в папке data\ будут сохранены!^)
echo ========================================================
echo.

set "ZIP_PATH=%~1"
if "%ZIP_PATH%"=="" (
    echo Перетащите скачанный с GitHub архив VideoTurtle-vX.Y.Z.zip в это окно и нажмите Enter:
    set /p ZIP_PATH="Путь к .zip архиву: "
)

set "ZIP_PATH=%ZIP_PATH:"=%"

if not exist "%ZIP_PATH%" (
    echo [ОШИБКА] Файл "%ZIP_PATH%" не найден.
    pause
    exit /b 1
)

if exist "data" (
    echo [1/3] Создаём резервную копию ваших настроек ^(data_backup^)...
    if exist "data_backup" rmdir /s /q "data_backup"
    xcopy "data" "data_backup\" /E /I /H /Y >nul
)

echo [2/3] Распаковываем новую версию поверх приложения...
powershell -NoProfile -Command "Expand-Archive -LiteralPath '%ZIP_PATH%' -DestinationPath '.' -Force"
if %ERRORLEVEL% neq 0 (
    echo [ОШИБКА] Не удалось распаковать архив. Убедитесь, что VideoTurtle закрыт.
    pause
    exit /b 1
)

if exist "data_backup" (
    xcopy "data_backup" "data\" /E /I /H /Y >nul
    rmdir /s /q "data_backup"
)

echo [3/3] Обновляем зависимости...
call npm install --omit=dev --no-audit --no-fund

echo.
echo [ГОТОВО] Обновление успешно установлено! Ваши ключи API и вход в Google сохранены.
echo Теперь запустите приложение через start.bat.
pause
