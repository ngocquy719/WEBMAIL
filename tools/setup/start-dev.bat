@echo off
REM Tool: Start Development Servers (Windows)
REM Category: setup
REM Created: 2026-02-12
REM Purpose: Start both backend and frontend in development mode on Windows
REM Usage: tools\setup\start-dev.bat

echo === Starting Development Servers ===
echo.

REM Check if we're in the right directory
if not exist "backend" (
    echo ERROR: Must run from project root directory
    exit /b 1
)
if not exist "frontend" (
    echo ERROR: Must run from project root directory
    exit /b 1
)

REM Start backend
echo Starting backend (port 3001)...
start "Backend" cmd /c "cd backend && npm run dev"

timeout /t 3

REM Start frontend
echo Starting frontend (port 3000)...
start "Frontend" cmd /c "cd frontend && npm run dev"

echo.
echo Development servers started!
echo.
echo Backend:  http://localhost:3001
echo Frontend: http://localhost:3000
echo.
echo Close the command windows to stop the servers
