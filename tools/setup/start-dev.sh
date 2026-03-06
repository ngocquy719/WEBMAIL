#!/usr/bin/env bash
# Tool: Start Development Servers
# Category: setup
# Created: 2026-02-12
# Purpose: Start both backend and frontend in development mode
# Usage: bash tools/setup/start-dev.sh

set -euo pipefail

echo "=== Starting Development Servers ==="
echo ""

# Check if we're in the right directory
if [ ! -d "backend" ] || [ ! -d "frontend" ]; then
    echo "❌ Must run from project root directory"
    exit 1
fi

# Start backend in background
echo "🚀 Starting backend (port 3001)..."
cd backend
npm run dev &
BACKEND_PID=$!
cd ..

sleep 3

# Start frontend in background
echo "🚀 Starting frontend (port 3000)..."
cd frontend
npm run dev &
FRONTEND_PID=$!
cd ..

echo ""
echo "✅ Development servers started!"
echo ""
echo "Backend:  http://localhost:3001"
echo "Frontend: http://localhost:3000"
echo ""
echo "Press Ctrl+C to stop both servers"
echo ""

# Wait for Ctrl+C
trap "kill $BACKEND_PID $FRONTEND_PID; exit" INT

wait
