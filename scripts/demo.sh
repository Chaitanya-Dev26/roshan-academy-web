#!/usr/bin/env bash
# The demo academy: a separate local database with sample students, for trying out the pages.
# Usage: npm run demo:setup (create or start fresh) | npm run dev:demo (open it)
set -euo pipefail
cd "$(dirname "$0")/.."

export DATABASE_URL="postgres://postgres@localhost:${DEV_DB_PORT:-5433}/roshan_demo"
# Never use another address for migrations, even if .env.local has one
export DATABASE_URL_UNPOOLED="$DATABASE_URL"
# DEMO_DB: videos are never deleted from Bunny in the demo. SAMPLE_DATA: show the database, not the built-in sample course.
export DEMO_DB=1 SAMPLE_DATA=off

DEV_DB_NAME=roshan_demo ./scripts/dev-db.sh up
case "${1:-dev}" in
  setup)
    npx drizzle-kit migrate
    npx tsx --env-file=.env.local scripts/seed-demo.ts
    ;;
  dev)
    npx next dev
    ;;
  problems)
    npx tsx --conditions=react-server --env-file=.env.local scripts/test-problems.ts "${2:-}"
    ;;
  *)
    echo "Usage: $0 setup|dev|problems" >&2
    exit 1
    ;;
esac
