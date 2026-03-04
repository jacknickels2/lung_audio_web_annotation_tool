@echo off
REM ─────────────────────────────────────────────────────────────
REM Lung Audio Annotation Tool — Windows Development Launcher
REM ─────────────────────────────────────────────────────────────

echo ╔═══════════════════════════════════════════════════════╗
echo ║   Lung Audio Annotation Tool — Starting...           ║
echo ╚═══════════════════════════════════════════════════════╝
echo.

set ROOT_DIR=%~dp0

REM ── Backend ──────────────────────────────────────────────────
echo → Setting up Python backend...
cd /d "%ROOT_DIR%backend"

if not exist "venv" (
    echo   Creating virtual environment...
    python -m venv venv
)

call venv\Scripts\activate.bat
pip install -q -r requirements.txt

echo   Starting backend on http://localhost:8000
start "Backend" cmd /c "venv\Scripts\activate.bat && uvicorn main:app --host 0.0.0.0 --port 8000 --reload"

REM ── Frontend ─────────────────────────────────────────────────
echo → Setting up React frontend...
cd /d "%ROOT_DIR%frontend"

if not exist "node_modules" (
    echo   Installing npm dependencies...
    call npm install
)

echo   Starting frontend on http://localhost:3000
start "Frontend" cmd /c "npm run dev"

echo.
echo ╔═══════════════════════════════════════════════════════╗
echo ║  ✓ App is running!                                   ║
echo ║                                                      ║
echo ║  Frontend:  http://localhost:3000                     ║
echo ║  Backend:   http://localhost:8000                     ║
echo ║  API Docs:  http://localhost:8000/docs                ║
echo ║                                                      ║
echo ║  Default admin login:                                 ║
echo ║    Username: admin                                    ║
echo ║    Password: admin123                                 ║
echo ║                                                      ║
echo ║  Close the terminal windows to stop.                  ║
echo ╚═══════════════════════════════════════════════════════╝
echo.
pause
