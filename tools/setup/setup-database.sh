#!/usr/bin/env bash
# Tool: Database Setup Script
# Category: setup
# Created: 2026-02-12
# Purpose: Initialize PostgreSQL database and schema
# Usage: bash tools/setup/setup-database.sh <database_name> <username> <password>

set -euo pipefail

DB_NAME=${1:-webmail_management}
DB_USER=${2:-postgres}
DB_PASS=${3:-password}

echo "=== PostgreSQL Database Setup ==="
echo "Database: $DB_NAME"
echo "User: $DB_USER"
echo ""

# Check if PostgreSQL is installed
if ! command -v psql &> /dev/null; then
    echo "❌ PostgreSQL is not installed. Please install it first."
    exit 1
fi

# Create database
echo "📊 Creating database..."
psql -U $DB_USER -c "CREATE DATABASE $DB_NAME;" || echo "Database may already exist"

# Run schema
echo "📋 Creating schema..."
psql -U $DB_USER -d $DB_NAME -f tools/data/schema.sql

echo ""
echo "✅ Database setup complete!"
echo ""
echo "Connection string:"
echo "postgresql://$DB_USER:$DB_PASS@localhost:5432/$DB_NAME"
echo ""
echo "Next steps:"
echo "1. Copy backend/.env.example to backend/.env"
echo "2. Update DATABASE_URL in backend/.env"
echo "3. Run: cd backend && npm run dev"
