#!/usr/bin/env bash
set -euo pipefail
umask 077
dir="$HOME/.local/share/hongscript"
mkdir -p "$dir/secrets" "$dir/runtime"
for name in db auth; do
  if [[ ! -e "$dir/secrets/$name" ]]; then openssl rand -hex 36 > "$dir/secrets/$name"; fi
done
setfacl -m u:999:r "$dir/secrets/db"
