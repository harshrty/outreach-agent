#!/bin/bash
set -e
cd "$(dirname "$0")"

echo "Starting Outreach Agent Dashboard..."
echo ""

# Check for venv
PYTHON="python3"
if [ -d "venv" ]; then
  PYTHON="venv/bin/python"
fi

# Start backend
echo "→ Backend:  http://localhost:8000"
$PYTHON -m uvicorn backend.main:app --reload --port 8000 &
BACKEND_PID=$!

# Start frontend
echo "→ Frontend: http://localhost:5173"
cd frontend && npm run dev &
FRONTEND_PID=$!

echo ""
echo "Dashboard ready at http://localhost:5173"
echo "Press Ctrl+C to stop."
echo ""

trap "echo ''; echo 'Stopping...'; kill $BACKEND_PID $FRONTEND_PID 2>/dev/null; exit 0" INT TERM
wait
