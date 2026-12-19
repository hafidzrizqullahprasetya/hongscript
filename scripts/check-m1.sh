#!/usr/bin/env bash
# Run from any directory. Install desktop dependencies with npm ci before the first run.
set -euo pipefail
cd "$(dirname "$0")/.."
npm_bin="${NPM_BIN:-$HOME/.local/bin/npm-real}"
if ! test -x "$npm_bin"; then npm_bin=npm; fi
export CARGO_BUILD_JOBS="${CARGO_BUILD_JOBS:-3}"
cargo test --release --all-targets --locked
(
  cd desktop
  "$npm_bin" run build
  cargo test --release --locked --features custom-protocol --manifest-path src-tauri/Cargo.toml
  "$npm_bin" run desktop
  "$npm_bin" run preview:offline
)
