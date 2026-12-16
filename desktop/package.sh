#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
rid=${1:?runtime identifier required}
out=$(mktemp -d)
trap 'rm -rf "$out"' EXIT
name=MosaicReader-$rid
root=$out/$name
bin=$root
if [[ $rid == osx-* ]]; then
  contents=$root/MosaicReader.app/Contents
  bin=$contents/MacOS
  mkdir -p "$bin"
  cat > "$contents/Info.plist" <<PLIST
<?xml version="1.0" encoding="UTF-8"?>
<plist version="1.0"><dict>
<key>CFBundleExecutable</key><string>MosaicReader</string>
<key>CFBundleIdentifier</key><string>com.github.Shiaoming123.MosaicReader</string>
<key>CFBundleName</key><string>MosaicReader</string>
<key>CFBundlePackageType</key><string>APPL</string>
<key>CFBundleShortVersionString</key><string>0.4.0</string>
<key>NSHighResolutionCapable</key><true/>
</dict></plist>
PLIST
fi
dotnet publish desktop/MosaicReader.csproj -c Release -r "$rid" --self-contained -o "$bin" -p:DebugType=None
"$bin/MosaicReader" --test-sample "$root/sample.png"
cp -R desktop/licenses "$root/"
packages=${NUGET_PACKAGES:-$HOME/.nuget/packages}
cp "$packages/skiasharp/2.88.9/LICENSE.txt" "$root/licenses/SkiaSharp.txt"
cp "$packages/skiasharp/2.88.9/THIRD-PARTY-NOTICES.txt" "$root/licenses/"
cp "$packages/harfbuzzsharp/8.3.1.1/LICENSE.txt" "$root/licenses/HarfBuzzSharp.txt"
cp docs/assets/jieba.txt "$root/licenses/"
cp LICENSE NOTICE THIRD_PARTY.md README*.md "$root/"
cp "$(dirname "$(realpath "$(command -v dotnet)")")"/{LICENSE,ThirdPartyNotices}.txt "$root/"
if [[ $rid == osx-* ]]; then
  codesign --force --deep --sign - "$root/MosaicReader.app"
  codesign --verify --deep --strict "$root/MosaicReader.app"
  MOSAIC_SMOKE_TEST=1 "$bin/MosaicReader"
  ditto -c -k --keepParent "$root" "$name.zip"
else
  MOSAIC_SMOKE_TEST=1 xvfb-run -a "$bin/MosaicReader"
  tar czf "$name.tar.gz" -C "$out" "$name"
fi
