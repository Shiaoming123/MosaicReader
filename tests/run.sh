#!/usr/bin/env bash
set -euo pipefail
root="$(cd "$(dirname "${BASH_SOURCE[0]}")"/.. && pwd)"
out="${1:?Provide a dedicated directory for generated files}"
suite="${2:-all}"
case "$suite" in all|base|extended) ;; *) echo "Suite must be all, base, or extended" >&2; exit 2 ;; esac
mkdir -p "$out"
cd "$out"
export TEMP="$(cygpath -w "$PWD")" TMP="$(cygpath -w "$PWD")"
csc=/c/Windows/Microsoft.NET/Framework64/v4.0.30319/csc.exe
for file in WinSamples eval; do
 "$csc" -nologo -platform:x64 -optimize+ -codepage:65001 "-out:$file.exe" "$(cygpath -w "$root/tests/$file.cs")"
done
assembly="${MOSAIC_READER_ASSEMBLY:-}"
if [[ -z "$assembly" ]]; then
 "$csc" -nologo -platform:x64 -optimize+ -codepage:65001 -target:library -out:engine-under-test.dll \
  "-resource:$(cygpath -w "$root/src/words.bin"),words.bin" \
  "$(cygpath -w "$root/src/Reader.cs")" "$(cygpath -w "$root/src/Adaptive.cs")"
 cp "$root/freetype.dll" .
 assembly="$PWD/engine-under-test.dll"
fi
groups=()
if [[ "$suite" != extended ]]; then
 python "$root/tests/samples.py" hold
 ./WinSamples.exe independent hold
 groups+=(hold.tsv independent.tsv)
fi
if [[ "$suite" != base ]]; then
 python "$root/tests/extended.py" manifest
 ./WinSamples.exe extra novel
 python "$root/tests/extended.py" images
 groups+=(extra.tsv bubbles.tsv negative.tsv)
fi
inputs="$(cut -f1 "${groups[@]}" | paste -sd,)"
./eval.exe "$assembly" "$inputs" > results.tsv
if [[ "${MOSAIC_READER_REPORT_ONLY:-0}" == 1 ]]; then
 python "$root/tests/score.py" results.tsv "${groups[@]}" --report-only
else
 python "$root/tests/score.py" results.tsv "${groups[@]}"
fi
