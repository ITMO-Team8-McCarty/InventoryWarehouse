#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
docker compose up -d --build --wait
# The backend applies migrations before serving /health.
i=0
until docker compose exec -T backend sh -ec 'wget -q -O /dev/null "http://127.0.0.1:${HTTP_PORT:-8080}/health"'; do
  i=$((i+1))
  if [ "$i" -ge 30 ]; then
    docker compose logs --tail 40 backend
    exit 1
  fi
  sleep 1
done
docker compose exec -T postgres sh -ec 'psql -X -v ON_ERROR_STOP=1 -p "$POSTGRES_PORT" -U "$POSTGRES_USER" -d "$POSTGRES_DB"' < scripts/seed.sql
