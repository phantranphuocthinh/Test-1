@echo off
setlocal
title C172S Interactive Aircraft Laboratory

echo ====================================================================
echo   C172S INTERACTIVE AIRCRAFT LABORATORY - Windows Launcher
echo ====================================================================
echo.

where node >nul 2>nul
if errorlevel 1 (
  echo [ERROR] Node.js is not installed.
  echo Please install Node.js 22 LTS from https://nodejs.org and re-run start.bat.
  pause
  exit /b 1
)

if not exist "node_modules" (
  echo [1/3] Installing local dependencies for offline operation...
  call npm install
  if errorlevel 1 (
    echo [ERROR] Dependency installation failed.
    pause
    exit /b 1
  )
)

echo [2/3] Starting local development server on http://localhost:3000 ...
start "" "http://localhost:3000"
call npm run dev

endlocal
