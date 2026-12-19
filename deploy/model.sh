#!/usr/bin/env bash
# Connect only to the existing loopback endpoint. Never publish a model port.
set -euo pipefail
umask 077
dir="$HOME/.local/share/hongscript"
mkdir -p "$dir/secrets" "$dir/runtime" "$HOME/.config/systemd/user"
client="$(command -v ssh)"
ssh -o BatchMode=yes -o ConnectTimeout=10 praktikan-ai 'test -s ~/models/qwen4-35b-a3b/.api-key && cat ~/models/qwen4-35b-a3b/.api-key' > "$dir/secrets/qwen.new"
test -s "$dir/secrets/qwen.new"
mv "$dir/secrets/qwen.new" "$dir/secrets/qwen"
cat > "$HOME/.config/systemd/user/hongscript-model.service" <<UNIT
[Unit]
Description=HongScript private connection to Praktikan Qwen4
After=network-online.target
[Service]
ExecStart=$client -NT -o BatchMode=yes -o ExitOnForwardFailure=yes -o ServerAliveInterval=25 -o ServerAliveCountMax=3 -o StreamLocalBindUnlink=yes -L $dir/runtime/model.sock:127.0.0.1:8081 -L $dir/runtime/embed.sock:127.0.0.1:11434 praktikan-ai
Restart=on-failure
RestartSec=15
[Install]
WantedBy=default.target
UNIT
systemctl --user daemon-reload
systemctl --user enable hongscript-model.service
systemctl --user restart hongscript-model.service
