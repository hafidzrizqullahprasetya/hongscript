#!/usr/bin/env bash
# M0-05. One throwaway database and one dev identity, never the live project.
set -euo pipefail
cd "$(dirname "$0")/../.."
root=$(pwd -P)
bin="$root/spikes/m0/src-tauri/target/release/hongscript-m0"
test -x "$bin" || { echo "Bangun aplikasi M0 dahulu."; exit 1; }
mkdir -p target/m0
work=$(mktemp -d "$root/target/m0/sync.XXXXXXXX")
repo="${HONGFILMS_REPO:-$root/../hongfilms}"
git -C "$repo" archive HEAD:apps/sync | tar -x -C "$work"
git -C "$repo" rev-parse HEAD
cd "$work"
bash scripts/init-env.sh
# Existing container provides Node + dependencies. Source and migrations are from the local checkout.
cat > lab.yml <<'YAML'
services:
  sync-api: &api
    image: ghcr.io/hafidzrizqullahprasetya/hongfilms-sync@sha256:935c22e88aeaa18155d81db416f8beebcd319881f65ffdf569702c450ceda6f6
    volumes:
      - ./src:/app/src:ro
      - ./migrations:/app/migrations:ro
    restart: "no"
  dev-auth: *api
  postgres:
    restart: "no"
  powersync:
    restart: "no"
YAML
export SYNC_PG_PORT=55439 POWERSYNC_PORT=18580 SYNC_API_PORT=18581 DEV_AUTH_PORT=18582
export SYNC_CORS_ORIGINS='tauri://localhost,http://tauri.localhost,https://tauri.localhost'
export AUTH_ISSUER=http://dev-auth:8482 AUTH_JWKS_URI=http://dev-auth:8482/api/auth/jwks
unset POSTGRES_USER POSTGRES_DB POSTGRES_PASSWORD SYNC_API_PASSWORD POWERSYNC_PASSWORD POWERSYNC_STORAGE_PASSWORD SYNC_INTERNAL_TOKEN
project="hongscript-m0-$(basename "$work" | tr '[:upper:].' '[:lower:]-')"
stack=("${DOCKER_BIN:-docker}" compose -p "$project" --env-file .env -f docker-compose.yml -f lab.yml --profile dev)
cleanup() {
  "${stack[@]}" down --volumes --timeout 5
  unlink "$work/.env"
}
trap cleanup EXIT
"${stack[@]}" up --no-build --pull never -d --wait --wait-timeout 100
M0_DEV_TOKEN=$(curl -fsS http://127.0.0.1:18582/dev/token -H 'Content-Type: application/json' \
  --data '{"sub":"hongscript-m0"}' | node -p "JSON.parse(require('fs').readFileSync(0)).token")
export M0_DEV_TOKEN WEBKIT_DISABLE_DMABUF_RENDERER=1 XDG_DATA_HOME="$work/profile"
timeout 65s xvfb-run -a "$bin" --sync
unset M0_DEV_TOKEN
rows=$("${stack[@]}" exec -T postgres psql -U postgres -d hongfilms -Atc \
  "select count(*) from project where title = 'M0 ' || id::text")
test "$rows" = 1
echo "PostgreSQL: $rows proyek sintetis."
