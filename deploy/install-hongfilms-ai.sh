#!/usr/bin/env bash
# One-time operation for the owner of the inference host. Never runs in the browser.
set -euo pipefail
dir=${HONGFILMS_AI_DIR:-"$HOME/.local/share/hongscript/ai"}
case "${HONGFILMS_AI_ENGINE:-qwen}" in
  deepseek)
    file=DeepSeek-R1-Distill-Qwen-1.5B-Q4_K_M.gguf
    sha=1741e5b2d062b07acf048bf0d2c514dadf2a48f94e2b4aa0cfe069af3838ee2f
    url=https://huggingface.co/bartowski/DeepSeek-R1-Distill-Qwen-1.5B-GGUF/resolve/9cc28b17e86fa2415fcb070f8ee5ec27c965aa61
    ;;
  qwen)
    file=Qwen3.5-0.8B-Q4_K_M.gguf
    sha=bd258782e35f7f458f8aced1adc053e6e92e89bc735ba3be89d38a06121dc517
    url=https://huggingface.co/unsloth/Qwen3.5-0.8B-GGUF/resolve/6ab461498e2023f6e3c1baea90a8f0fe38ab64d0
    ;;
  *) echo 'Pilihan mesin tidak tersedia.' >&2; exit 1 ;;
esac
mkdir -p "$dir"
cd "$dir"
verify() {
  if command -v sha256sum >/dev/null; then
    echo "$sha  $1" | sha256sum -c -
  else
    echo "$sha  $1" | shasum -a 256 -c -
  fi
}
if test -f "$file"; then
  verify "$file"
else
  curl -fsSL --proto '=https' --proto-redir '=https' --retry 4 --continue-at - "$url/$file" -o "$file.part"
  verify "$file.part"
  chmod 644 "$file.part"
  mv "$file.part" "$file"
fi
ln -sfn "$file" "hongfilms-${HONGFILMS_AI_ENGINE:-qwen}.gguf"
echo 'Berkas HongFilms AI siap.'
