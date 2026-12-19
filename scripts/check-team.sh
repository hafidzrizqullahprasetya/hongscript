#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p target
work=$(mktemp -d "$PWD/target/team.XXXXXXXX")
trap 'rm -rf -- "$work"' EXIT
git -C "${HONGFILMS_REPO:-../hongfilms}" archive HEAD:apps/sync package.json package-lock.json src/auth.ts src/devAuth.ts | tar -xf - -C "$work"
npm_bin="${NPM_BIN:-$HOME/.local/bin/npm-real}"
if ! test -x "$npm_bin"; then npm_bin=npm; fi
(cd "$work" && "$npm_bin" ci --ignore-scripts --omit=dev --no-audit --no-fund)
export HONG_TEST_PORT="${HONG_TEST_PORT:-18672}"
timeout 45s node pilot/test-team.mjs "$work"
