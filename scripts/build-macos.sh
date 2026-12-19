#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
cargo build --release --locked
target_dir="${CARGO_TARGET_DIR:-target}"
app="$target_dir/HongScript.app/Contents"
icons="$target_dir/HongScript.iconset"
mkdir -p "$app/MacOS" "$app/Resources" "$icons"
install -m 755 "$target_dir/release/hongscript" "$app/MacOS/HongScript"
cargo run --release --locked --example macos-icon -- "$target_dir/AppIcon.png"
for n in 16 32 128 256 512; do
    sips -z "$n" "$n" "$target_dir/AppIcon.png" --out "$icons/icon_${n}x${n}.png" >/dev/null
    sips -z "$((n*2))" "$((n*2))" "$target_dir/AppIcon.png" --out "$icons/icon_${n}x${n}@2x.png" >/dev/null
done
iconutil --convert icns "$icons" --output "$app/Resources/HongScript.icns"
cp assets/fonts/OFL.txt "$app/Resources/"
cat >"$app/Info.plist" <<'PLIST'
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
<key>CFBundleExecutable</key><string>HongScript</string>
<key>CFBundleName</key><string>HongScript</string>
<key>CFBundleIdentifier</key><string>app.hongscript.desktop</string>
<key>CFBundleIconFile</key><string>HongScript.icns</string>
<key>CFBundlePackageType</key><string>APPL</string>
<key>CFBundleShortVersionString</key><string>0.1.0</string>
<key>CFBundleVersion</key><string>1</string>
<key>NSHighResolutionCapable</key><true/>
</dict></plist>
PLIST
plutil -lint "$app/Info.plist"
sign=(--sign -)
if [[ -n "${DEVELOPER_ID_APPLICATION:-}" ]]; then
    sign=(--sign "$DEVELOPER_ID_APPLICATION" --timestamp)
fi
codesign --force --options runtime "${sign[@]}" "$target_dir/HongScript.app"
codesign --verify --strict "$target_dir/HongScript.app"
