@echo off
setlocal
cd /d "%~dp0"
title DEX Labs - Install

echo ============================================
echo   DEX Labs - Installer
echo ============================================
echo.

where node >nul 2>nul
if %errorlevel% neq 0 (
  echo [ERROR] Node.js was not found on this computer.
  echo Please install Node.js LTS from https://nodejs.org first,
  echo then run install.bat again.
  echo.
  pause
  exit /b 1
)
echo [OK] Node.js found.

echo.
echo Installing dependencies, this happens once and may take a minute...
call npm ci --omit=dev --ignore-scripts --no-audit --no-fund
if %errorlevel% neq 0 (
  echo [ERROR] Dependency installation failed. Check your internet connection and try again.
  pause
  exit /b 1
)
echo [OK] Dependencies installed.

echo.
echo Setting up the port configuration (first-time only)...
if not exist "data" mkdir data
if not exist "data\config.json" (
  powershell -NoProfile -Command "@{port=3002} | ConvertTo-Json | Set-Content -Path 'data\config.json' -Encoding UTF8"
)
for /f "usebackq delims=" %%p in (`powershell -NoProfile -Command "(Get-Content 'data\config.json' -Raw | ConvertFrom-Json).port"`) do set "DEXPORT=%%p"
if "%DEXPORT%"=="" set "DEXPORT=3002"
echo [OK] Using port %DEXPORT% (change anytime later via the tray icon's Settings menu).

echo.
echo Firewall settings are unchanged. Allow access only from trusted devices.

echo.
echo Generating the tray icon...
powershell -NoProfile -ExecutionPolicy Bypass -File "generate-icon.ps1" >nul 2>nul

echo.
echo Creating Desktop and Start Menu shortcuts...
powershell -NoProfile -ExecutionPolicy Bypass -File "create-shortcuts.ps1"
if %errorlevel% equ 0 (
  echo [OK] Shortcuts created - click either one anytime to open DEX Labs.
) else (
  echo [WARN] Could not create shortcuts - you can still use start.bat, or the auto-start below.
)

echo.
echo Setting up auto-start when you log into Windows...
call DEXLABS.bat /silent

echo.
echo Making sure port %DEXPORT% is free (stopping any stuck previous instance)...
call clear-port.bat
echo Starting the server now...
wscript.exe //nologo "%~dp0run-hidden.vbs"
timeout /t 2 >nul

echo.
echo ============================================
echo   All done!
echo ============================================
echo On this PC, open:      http://localhost:%DEXPORT%
echo From phones on WiFi:
ipconfig | findstr /i "IPv4"
echo   (use one of the addresses above with :%DEXPORT%)
echo.
echo Look for the DEX Labs icon in your system tray (near the clock) -
echo click it for Console / Update / Settings / Exit.
echo A "DEX Labs" shortcut is also on your Desktop and in your Start Menu.
echo.
echo The server now also starts automatically whenever you log in.
echo Use stop.bat to stop it, or uninstall.bat to remove auto-start.
echo.
echo The optional Landing Page can be toggled from the tray menu.
echo.
pause
