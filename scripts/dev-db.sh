#!/usr/bin/env bash
# Local development Postgres (no Docker).
# Usage: npm run db:up | db:down | db:status
#
# Data lives OUTSIDE the project on purpose: Postgres writes constantly, and Next's file watcher
# would see those writes and reload the page in a loop.
set -euo pipefail

PG_BIN="${PG_BIN:-/opt/homebrew/opt/postgresql@15/bin}"
DIR="${DEV_DB_DIR:-$HOME/.local/share/roshan-academy/pg}"
DATA="$DIR/data"
LOG="$DIR/postgres.log"
PORT="${DEV_DB_PORT:-5433}"
DB="${DEV_DB_NAME:-roshan}"

case "${1:-up}" in
  up)
    if [ ! -d "$DATA" ]; then
      mkdir -p "$DIR"
      "$PG_BIN/initdb" -D "$DATA" -U postgres --auth=trust --encoding=UTF8 >/dev/null
      echo "Initialised local database in $DIR"
    fi
    if "$PG_BIN/pg_ctl" -D "$DATA" status >/dev/null 2>&1; then
      echo "Postgres already running on port $PORT"
    else
      "$PG_BIN/pg_ctl" -D "$DATA" -l "$LOG" -o "-p $PORT -k /tmp -c listen_addresses=localhost" -w start >/dev/null
      echo "Postgres started on port $PORT"
    fi
    "$PG_BIN/psql" -h localhost -p "$PORT" -U postgres -tAc "SELECT 1 FROM pg_database WHERE datname='$DB'" | grep -q 1 \
      || { "$PG_BIN/createdb" -h localhost -p "$PORT" -U postgres "$DB" && echo "Created database $DB"; }
    ;;
  down)
    "$PG_BIN/pg_ctl" -D "$DATA" -w stop >/dev/null && echo "Postgres stopped"
    ;;
  status)
    "$PG_BIN/pg_ctl" -D "$DATA" status
    ;;
  *)
    echo "Usage: $0 up|down|status" >&2
    exit 1
    ;;
esac
