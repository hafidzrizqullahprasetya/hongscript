#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
umask 077
runtime="$HOME/.local/share/hongscript"
mkdir -p "$runtime/runtime" "$HOME/.config/systemd/user"
chmod 700 "$runtime/runtime"
cat >"$HOME/.config/systemd/user/hongscript-assistant.service" <<UNIT
[Unit]
Description=HongScript local retrieval for Tauri
After=hongscript-model.service
[Service]
ExecStart="$(command -v node)" "$(pwd -P)/server/local.mjs"
Restart=on-failure
RestartSec=5
NoNewPrivileges=true
[Install]
WantedBy=default.target
UNIT
systemctl --user daemon-reload
systemctl --user enable hongscript-assistant.service
systemctl --user restart hongscript-assistant.service
