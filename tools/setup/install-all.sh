#!/usr/bin/env bash
# Tool: Install All Dependencies
# Category: setup
# Created: 2026-02-12
# Purpose: Install all project dependencies (backend + frontend)
# Usage: bash tools/setup/install-all.sh

set -euo pipefail

echo "=== Installing Project Dependencies ==="
echo ""

# Check Node.js
if ! command -v node &> /dev/null; then
    echo "❌ Node.js is not installed. Please install Node.js 18+ first."
    exit 1
fi

echo "Node.js version: $(node -v)"
echo "npm version: $(npm -v)"
echo ""

# Install backend dependencies
echo "📦 Installing backend dependencies..."
cd backend
npm install
npx prisma generate
cd ..

echo ""
echo "📦 Installing frontend dependencies..."
cd frontend
npm install
cd ..

echo ""
echo "📦 Installing Python dependencies for data tools..."
pip3 install psycopg2-binary

echo ""
echo "✅ All dependencies installed!"
echo ""
echo "Next steps:"
echo "1. Setup database: bash tools/setup/setup-database.sh"
echo "2. Import CSV data: python tools/data/import-csv.py 'icloud sample.csv' 'postgresql://...'"
echo "3. Start backend: cd backend && npm run dev"
echo "4. Start frontend: cd frontend && npm run dev"
