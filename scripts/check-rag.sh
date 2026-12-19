#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
ssh -o BatchMode=yes -o ConnectTimeout=10 -o ExitOnForwardFailure=yes -N -L 127.0.0.1:19437:127.0.0.1:11434 praktikan-ai &
tunnel=$!
trap 'kill "$tunnel" 2>/dev/null || true' EXIT
for _ in {1..20}; do
  kill -0 "$tunnel"
  if curl --max-time 2 -fsS http://127.0.0.1:19437/api/tags >/dev/null 2>&1; then break; fi
  sleep 1
done
kill -0 "$tunnel"
node pilot/rag.mjs
