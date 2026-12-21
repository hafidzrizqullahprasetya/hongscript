#!/usr/bin/env bash
# Build from a pinned archive. Leave the HongFilms worktree and other services untouched.
set -euo pipefail
cd "$(dirname "$0")/../.."
mkdir -p target
dst=$(mktemp -d "$PWD/target/landing-release.XXXXXXXX")
trap 'rm -rf -- "$dst"' EXIT
repo="${HONGFILMS_REPO:-../hongfilms}"
npm_bin="${NPM_BIN:-$HOME/.local/bin/npm-real}"
if [[ ! -x "$npm_bin" ]]; then npm_bin=npm; fi
revision=7f423f9349808ff38887edd251d6af81ff3a995b
if ! git -C "$repo" cat-file -e "$revision:apps/web" 2>/dev/null; then
  upstream=$(git -C "$repo" remote get-url origin)
  git init --bare -q "$dst/source.git"
  repo="$dst/source.git"
  git -C "$repo" fetch --no-tags --depth 1 --filter=blob:none "$upstream" "$revision"
fi
git -C "$repo" archive "$revision:apps/web" | tar -xC "$dst"
patch -s -p1 -d "$dst" <deploy/landing/site.patch
mkdir -p "$dst/public/screens"
digest=$(sha256sum deploy/landing/script-29b.webp | cut -c1-12)
cp deploy/landing/script-29b.webp "$dst/public/screens/hongscript-$digest.webp"
sed -i "s/hongscript-dark-29b.webp/hongscript-$digest.webp/" "$dst/components/ui/suite-showcase.tsx"
cp assets/app-icon.png "$dst/public/screens/script-icon.png"
(cd "$dst" && "$npm_bin" ci --no-audit --no-fund && "$npm_bin" test && "$npm_bin" run build)
case "${SCRIPT_ORIGIN:-demo}" in
 demo)
  mkdir -p "$dst/dist/hongscript"
  cp -R desktop/dist/{index.html,app.webmanifest,offline.js,icon.png,assets} "$dst/dist/hongscript/"
  sed -i 's|<base href="/">|<base href="/hongscript/">|' "$dst/dist/hongscript/index.html"
  ;;
 https://script.hongfilms.com)
  curl -fsS "$SCRIPT_ORIGIN/api/health" | grep -q '"ok":true'
  sed -i "/^    location \/ {/i\    location = /hongscript/ { return 302 $SCRIPT_ORIGIN/; }" "$dst/nginx.conf"
  ;;
 *) exit 1 ;;
esac
mkdir -p "$dst/context"
mv "$dst/nginx.conf" "$dst/dist" "$dst/context/"
docker build -f deploy/landing/Dockerfile -t hongfilms-landing:production-pages-20261219 "$dst/context"
