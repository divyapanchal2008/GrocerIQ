@echo off
title GrocerIQ Supermarket — Local Runner
cd /d "%~dp0"

echo ======================================================================
echo    🛒  GrocerIQ — Smart Supermarket POS & Inventory Analytics
echo ======================================================================
echo  Launching GrocerIQ completely locally on your computer...
echo.

:: Check if Python is available
where python >nul 2>nul
if %ERRORLEVEL% equ 0 (
    echo Starting local Python web server...
    python run_local.py
    goto end
)

:: Check if Node is available
where npx >nul 2>nul
if %ERRORLEVEL% equ 0 (
    echo Starting local Node server...
    start http://localhost:3000/frontend/
    npx serve . -l 3000
    goto end
)

:: Fallback: Direct browser launch
echo Opening frontend/index.html directly in your default browser...
start "" "frontend\index.html"

:end
