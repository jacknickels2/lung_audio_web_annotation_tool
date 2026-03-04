#!/usr/bin/env bash
# ─────────────────────────────────────────────────────────────
# Lung Audio Annotation Tool — Local Development Launcher
# ─────────────────────────────────────────────────────────────
set -e

ROOT_DIR="$(cd "$(dirname "$0")" && pwd)"

echo "╔═══════════════════════════════════════════════════════╗"
echo "║   Lung Audio Annotation Tool — Starting...           ║"
echo "╚═══════════════════════════════════════════════════════╝"
echo ""

# ── Backend ──────────────────────────────────────────────────
echo "→ Setting up Python backend..."
cd "$ROOT_DIR/backend"

if [ ! -d "venv" ]; then
    echo "  Creating virtual environment..."
    python3 -m venv venv
fi

source venv/bin/activate
pip install -q -r requirements.txt

echo "  Starting backend on http://localhost:8000"
uvicorn main:app --host 0.0.0.0 --port 8000 --reload &
BACKEND_PID=$!

# ── Frontend ─────────────────────────────────────────────────
echo "→ Setting up React frontend..."
cd "$ROOT_DIR/frontend"

if [ ! -d "node_modules" ]; then
    echo "  Installing npm dependencies..."
    npm install
fi

echo "  Starting frontend on http://localhost:3000"
npm run dev &
FRONTEND_PID=$!

echo ""
echo "╔═══════════════════════════════════════════════════════╗"
echo "║  ✓ App is running!                                   ║"
echo "║                                                      ║"
echo "║  Frontend:  http://localhost:3000                     ║"
echo "║  Backend:   http://localhost:8000                     ║"
echo "║  API Docs:  http://localhost:8000/docs                ║"
echo "║                                                      ║"
echo "║  Default admin login:                                 ║"
echo "║    Username: admin                                    ║"
echo "║    Password: admin123                                 ║"
echo "║                                                      ║"
echo "║  Press Ctrl+C to stop.                                ║"
echo "╚═══════════════════════════════════════════════════════╝"

cleanup() {
    echo ""
    echo "Shutting down..."
    kill $BACKEND_PID $FRONTEND_PID 2>/dev/null
    exit 0
}

trap cleanup INT TERM

wait
