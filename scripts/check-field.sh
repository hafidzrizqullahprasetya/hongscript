#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
name="hs-field-$$"
export PGPASSWORD
PGPASSWORD=$(openssl rand -hex 24)
export POSTGRES_PASSWORD="$PGPASSWORD"
docker run --rm -d --name "$name" --network none -e POSTGRES_DB=hongscript_test -e POSTGRES_PASSWORD postgres:17.10-bookworm >/dev/null
trap 'docker rm -f "$name" >/dev/null' EXIT
for _ in {1..30};do if docker exec "$name" pg_isready -h 127.0.0.1 -U postgres -d hongscript_test >/dev/null; then break; fi; sleep 1;done
docker run --rm --network "container:$name" -e PGHOST=127.0.0.1 -e PGPASSWORD -e PGUSER=postgres -e PGDATABASE=hongscript_test -v "$PWD/server:/app/server:ro" -v "$PWD/desktop/production:/app/desktop/production:ro" node:24-alpine node /app/server/check-team.mjs
