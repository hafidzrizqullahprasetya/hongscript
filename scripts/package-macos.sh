#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
target_dir="${CARGO_TARGET_DIR:-target}"
app="$target_dir/HongScript.app"
mode="${1:---local}"
case "$mode" in
  --local) unset DEVELOPER_ID_APPLICATION ;;
  --notarize)
    : "${DEVELOPER_ID_APPLICATION:?Set the Developer ID Application signing identity}"
    : "${NOTARY_PROFILE:?Set the notarytool keychain profile}"
    ;;
  *) echo "Usage: $0 [--local|--notarize]" >&2; exit 2 ;;
esac
./scripts/build-macos.sh
work=$(mktemp -d "$target_dir/packaging.XXXXXXXX")
mount="$work/volume"
mkdir "$mount"
cleanup() {
    if mountpoint_active; then hdiutil detach "$mount" || return; fi
    rm -rf "$work"
}
mountpoint_active() { [[ "$(stat -f %d "$mount")" != "$(stat -f %d "$work")" ]]; }
trap cleanup EXIT
hdiutil create -size 64m -fs HFS+ -volname HongScript "$work/staging.dmg"
hdiutil attach -nobrowse -mountpoint "$mount" "$work/staging.dmg"
ditto "$app" "$mount/HongScript.app"
ln -s /Applications "$mount/Applications"
cp "$app/Contents/Resources/HongScript.icns" "$mount/.VolumeIcon.icns"
SetFile -a C "$mount"
hdiutil detach "$mount"
dmg="$work/HongScript.dmg"
hdiutil convert "$work/staging.dmg" -format UDZO -o "$dmg"
if [[ "$mode" == --notarize ]]; then
    codesign --timestamp --sign "$DEVELOPER_ID_APPLICATION" "$dmg"
    xcrun notarytool submit "$dmg" --keychain-profile "$NOTARY_PROFILE" --wait
    xcrun stapler staple "$dmg"
    xcrun stapler validate "$dmg"
    spctl --assess --type open --context context:primary-signature --verbose=2 "$dmg"
else
    codesign --sign - "$dmg"
    echo 'Local ad-hoc build only. Not notarized by Apple.' >&2
fi
swift - "$app/Contents/Resources/HongScript.icns" "$dmg" <<'SWIFT'
import AppKit
let icon = NSImage(contentsOfFile: CommandLine.arguments[1])!
guard NSWorkspace.shared.setIcon(icon, forFile: CommandLine.arguments[2], options: []) else {
    fatalError("Could not apply Finder icon")
}
SWIFT
codesign --verify --strict "$dmg"
hdiutil verify "$dmg"
hdiutil attach -readonly -nobrowse -mountpoint "$mount" "$dmg"
codesign --verify --strict "$mount/HongScript.app"
cmp "$mount/HongScript.app/Contents/MacOS/HongScript" "$app/Contents/MacOS/HongScript"
cmp "$mount/.VolumeIcon.icns" "$app/Contents/Resources/HongScript.icns"
[[ "$(GetFileInfo -aC "$mount")" == 1 ]]
[[ "$(readlink "$mount/Applications")" == /Applications ]]
if [[ "$mode" == --notarize ]]; then
    spctl --assess --type execute --verbose=2 "$mount/HongScript.app"
fi
hdiutil detach "$mount"
mv -f "$dmg" "$target_dir/HongScript.dmg"
