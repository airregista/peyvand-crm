#!/bin/sh
set -e
echo "[entrypoint] applying migrations..."
alembic upgrade head
if [ "$SEED_ON_START" = "true" ]; then
  echo "[entrypoint] seeding initial data..."
  python -m app.initial_data
fi
exec "$@"
