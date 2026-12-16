#!/usr/bin/env bash
set -euo pipefail
# Run in Git Bash on Windows. Pass a disposable output directory.
output="${1:?Usage: bash bench/run.sh /path/to/disposable-output}"
mkdir -p "$output"
output="$(cd "$output" && pwd)"
mkdir -p "$output/tmp"
export TEMP="$(cygpath -w "$output/tmp")"
export TMP="$TEMP"
source_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
compiler="${CSC:-/c/Windows/Microsoft.NET/Framework64/v4.0.30319/csc.exe}"
"$compiler" -nologo -optimize+ -platform:x64 "-out:$(cygpath -w "$output/Kernel.exe")" "$(cygpath -w "$source_dir/Kernel.cs")"
rustc -C opt-level=3 -C codegen-units=1 -o "$output/kernel-rust.exe" "$source_dir/kernel.rs"
rustc -Vv > "$output/environment.txt"
"$compiler" -help | head -3 >> "$output/environment.txt" || true
"$output/kernel-rust.exe" > "$output/rust.log"
"$output/Kernel.exe" > "$output/csharp.log"
cat "$output/rust.log" "$output/csharp.log"
