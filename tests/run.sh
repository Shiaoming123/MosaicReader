#!/usr/bin/env bash
set -euo pipefail
root="$(cd "$(dirname "${BASH_SOURCE[0]}")"/.. && pwd)"
out="${1:?Provide a dedicated directory for generated files}"
mkdir -p "$out"
cd "$out"
export TEMP="$(cygpath -w "$PWD")" TMP="$(cygpath -w "$PWD")"
csc=/c/Windows/Microsoft.NET/Framework64/v4.0.30319/csc.exe
for file in WinSamples eval; do
 "$csc" -nologo -platform:x64 -optimize+ -codepage:65001 "-out:$file.exe" "$(cygpath -w "$root/tests/$file.cs")"
done
python "$root/tests/samples.py" hold
./WinSamples.exe independent hold
./eval.exe "$root/MosaicReader.exe" "$(cut -f1 hold.tsv independent.tsv | paste -sd,)" > results.tsv
python "$root/tests/score.py" results.tsv
