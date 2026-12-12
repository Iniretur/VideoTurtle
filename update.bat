@echo off
chcp 65001 >nul
title VideoTurtle - Obnovlenie
cd /d "%~dp0"

echo ========================================================
echo   VideoTurtle - Bezopasnoe obnovlenie versii
echo   (Vse vashi klyuchi v papke data\ budut sohraneny!)
echo ========================================================
echo.

set "ZIP_PATH=%~1"
if not "%ZIP_PATH%"=="" goto check_zip

echo Peretashchite skachannyi s GitHub arhiv VideoTurtle-vX.Y.Z.zip v eto okno i nazhmite Enter:
set /p ZIP_PATH="Put k .zip arhivu: "

:check_zip
set "ZIP_PATH=%ZIP_PATH:"=%"
if exist "%ZIP_PATH%" goto do_backup

echo [OSHIBKA] Fail "%ZIP_PATH%" ne naiden.
pause
exit /b 1

:do_backup
if not exist "data" goto do_extract
echo [1/3] Sozdaem rezervnuyu kopiyu nastroek ^(data_backup^)...
if exist "data_backup" rmdir /s /q "data_backup"
xcopy "data" "data_backup\" /E /I /H /Y >nul

:do_extract
echo [2/3] Raspakovyvaem novuyu versiyu...
powershell -NoProfile -Command "Expand-Archive -LiteralPath '%ZIP_PATH%' -DestinationPath '.' -Force"
if errorlevel 1 goto extract_failed

if not exist "data_backup" goto finish_update
xcopy "data_backup" "data\" /E /I /H /Y >nul
rmdir /s /q "data_backup"

:finish_update
echo [3/3] Gotovo! Obnovlenie ustanovleno, klyuchi v data\ sohraneny.
echo Teper zapustite start.bat.
pause
exit /b 0

:extract_failed
echo [OSHIBKA] Ne udalos raspakovat arhiv. Zakroite VideoTurtle (stop.bat) i povtorite.
pause
exit /b 1
