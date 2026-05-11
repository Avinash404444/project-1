#!/bin/bash

echo ""
echo "╔══════════════════════════════════════════════╗"
echo "║          FitTrack AI — Startup Script        ║"
echo "╚══════════════════════════════════════════════╝"
echo ""

# ─── Backend ───────────────────────────────────────
echo "📦 Setting up Python backend..."
cd "$(dirname "$0")/backend"

python3 -m pip install -r requirements.txt -q

echo "🚀 Starting FastAPI backend on http://localhost:8000 ..."
python3 -m uvicorn main:app --host 0.0.0.0 --port 8000 --reload &
BACKEND_PID=$!

# ─── Frontend ──────────────────────────────────────
echo ""
echo "📦 Installing frontend dependencies..."
cd "$(dirname "$0")/frontend"

npm install -q

echo "🎨 Starting React frontend on http://localhost:5173 ..."
npm run dev &
FRONTEND_PID=$!

echo ""
echo "✅  Both servers are running!"
echo ""
echo "   Frontend  →  http://localhost:5173"
echo "   Backend   →  http://localhost:8000"
echo "   API Docs  →  http://localhost:8000/docs"
echo ""
echo "Press Ctrl+C to stop both servers."
echo ""

trap "kill $BACKEND_PID $FRONTEND_PID 2>/dev/null; echo 'Servers stopped.'" EXIT
wait
