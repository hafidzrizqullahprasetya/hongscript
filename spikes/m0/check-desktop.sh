#!/usr/bin/env bash
# Smoke test the Linux package contents without installing them system-wide.
set -euo pipefail
cd "$(dirname "$0")/../.."
mkdir -p target/m0
work=$(mktemp -d "$PWD/target/m0/check.XXXXXXXX")
export CARGO_BUILD_JOBS="${CARGO_BUILD_JOBS:-3}"
npm_bin="${NPM_BIN:-$HOME/.local/bin/npm-real}"
if ! test -x "$npm_bin"; then npm_bin=npm; fi

cargo test --release --all-targets --locked
cargo build --release --locked
(
  cd spikes/m0
  "$npm_bin" ci --no-audit --no-fund
  "$npm_bin" run build
  "$npm_bin" run desktop
)
dpkg-deb -x spikes/m0/src-tauri/target/release/bundle/deb/"HongScript M0_0.1.0_amd64.deb" "$work/pkg"
export TMPDIR="$work" XDG_DATA_HOME="$work/profile" WEBKIT_DISABLE_DMABUF_RENDERER=1
timeout 25s xvfb-run -a "$work/pkg/usr/bin/hongscript-m0" --verify | tee "$work/verify.log"
sample=$(sed -n 's/^M0_FOLDER=//p' "$work/verify.log")
test -f "$sample/sesudah.pdf"
python3 spikes/m0/verify.py "$sample" | tee "$work/summary.json"
