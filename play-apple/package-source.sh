#!/bin/bash
# Package the committed, unsigned Apple clients, preserving relative Xcode paths.
set -euo pipefail
cd "$(dirname "$0")/.."
revision=$(git rev-parse --verify HEAD)

# Only these files can ship. No directory pathspecs, signing profiles, certificates,
# provider settings, xcuserdata or local build products enter the source archive.
files=(
  LICENSE
  play-apple/{ControllerInput.swift,GameSite.swift,package-source.sh}
  play-apple/Tests/{ControllerInputTests,GameSiteTests}.swift
  play-mobile-iOS/Emberwake/{AppDelegate,ConnectionView,GameBridge,GameViewController}.swift
  play-mobile-iOS/Emberwake/{LaunchScreen.storyboard,PrivacyInfo.xcprivacy,Title.png}
  play-mobile-iOS/Emberwake/Assets.xcassets/{Contents.json,AccentColor.colorset/Contents.json}
  play-mobile-iOS/Emberwake/Assets.xcassets/AppIcon.appiconset/{Contents.json,AppIcon.png}
  play-iPad/Emberwake/{TabletControls,TabletGuide}.swift
  play-macOS/Emberwake/{AppDelegate,ConnectionView,GameWindow,Page}.swift
  play-macOS/Emberwake/{Emberwake.entitlements,Emberwake.icns}
  play-macOS/EmberwakeTests/PageTests.swift
)
for platform in play-mobile-iOS play-iPad play-macOS; do
  files+=(
    "$platform/README.md"
    "$platform/Emberwake/Info.plist"
    "$platform/Emberwake.xcodeproj/project.pbxproj"
    "$platform/Emberwake.xcodeproj/xcshareddata/xcschemes/Emberwake.xcscheme"
    "$platform/EmberwakeUITests/EmberwakeUITests.swift"
  )
done

# Reject missing files, substituted directories, submodules and symbolic links.
expected=$(printf '%s\n' "${files[@]}" | LC_ALL=C sort)
actual=$(git ls-tree -r "$revision" -- "${files[@]}" |
  awk -F '\t' '$1 ~ /^100(644|755) blob / { print $2 }' | LC_ALL=C sort)
if [[ "$expected" != "$actual" ]]; then
  echo "Committed Apple sources differ from the required files in play-apple/package-source.sh." >&2
  diff -u <(echo "$expected") <(echo "$actual") >&2 || true
  exit 1
fi

mkdir -p release
archive=release/Emberwake-Xcode.zip
temporary=$(mktemp release/Emberwake-Xcode.XXXXXXXX)
trap 'rm -f "$temporary"' EXIT
git archive --format=zip --output="$temporary" "$revision" -- "${files[@]}"
unzip -tq "$temporary"
if [[ "$(unzip -Z1 "$temporary" | grep -v '/$' | LC_ALL=C sort)" != "$expected" ]]; then
  echo "Archive contents differ from the required Apple files." >&2
  exit 1
fi
mv "$temporary" "$archive"
echo "Packaged $revision in $archive"
