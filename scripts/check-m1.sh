#!/usr/bin/env bash
# Run from any directory. Install desktop dependencies with pnpm install --frozen-lockfile before the first run.
set -euo pipefail
cd "$(dirname "$0")/.."
export CARGO_BUILD_JOBS="${CARGO_BUILD_JOBS:-3}"
cargo test --release --all-targets --locked
(
  cd desktop
  pnpm run build
  cargo test --release --locked --features custom-protocol --manifest-path src-tauri/Cargo.toml
  pnpm run desktop
  pnpm run preview:offline
)
