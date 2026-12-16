# Regression tests

## Browser v0.5.1

Serve [docs](../docs/browser.md) with `python -m http.server 8000 --bind 127.0.0.1 --directory docs` from the repository root. In a second terminal, use Node with Playwright and its matching Chromium, and Python 3.10 or later. The scripts neither install packages nor download browser binaries. Use a writable scratch directory outside version control. The recorded run used Windows, Chromium 151, Arial, Calibri, Segoe UI, Consolas, Courier New, Microsoft YaHei, SimSun, Microsoft JhengHei, MS Gothic, Yu Gothic and Malgun Gothic. Canvas can substitute another face if a font is absent.

```sh
out=D:/CodexTemp/MosaicReader/web-tests
mkdir -p "$out"
url=http://127.0.0.1:8000/
node tests/browser.cjs "$url"
node tests/samples.cjs "$url"
node tests/latin.cjs
node tests/proportional.cjs
for split in dev test; do
  node tests/multiscript.cjs "$url" "$split" all > "$out/$split.jsonl"
  python -B tests/score-scripts.py "$out/$split.jsonl" "$split" --detail
  node tests/multiscript.cjs "$url" "$split" all --alphabet > "$out/alphabet-$split.jsonl"
  python -B tests/score-scripts.py "$out/alphabet-$split.jsonl" "$split" --alphabet --detail
done
```

The browser smoke test checks the pixel cursors and forced-color fallback alongside editing, cropping and slider interactions. The PNG runner draws whole lines in a separate page. It imports anonymous images at automatic settings, observes the worker response and checks the displayed text. It disables the browser network after startup and fails on late requests. The [primary](multiscript.tsv) and [alphabet](alphabet.tsv) fixtures retain separate splits. The [layout set](layout.tsv) has a test split only. Complete rows and a single source renderer are required for scoring. With `--strict` a single difference fails the scorer. Keep the default report mode when measuring errors and rejections on the test split.

### Change how the source image is drawn

`--dom` captures CSS text with Playwright at device scale 1 before averaging the square blocks. The Windows command below uses TextRenderer, which checks the requested font identity and glyph coverage. Its PNGs and a copy of the source manifest stay in the supplied directory. Run these commands from Git Bash with the browser server and environment above.

```sh
csc=/c/Windows/Microsoft.NET/Framework64/v4.0.30319/csc.exe
"$csc" -nologo -optimize+ -platform:x64 -codepage:65001 "-out:$(cygpath -w "$out/WinSamples.exe")" "$(cygpath -w "$PWD/tests/WinSamples.cs")"
for corpus in multiscript alphabet layout renderer followup; do
  flags=()
  if [[ "$corpus" != multiscript ]]; then flags+=("--$corpus"); fi
  node tests/multiscript.cjs "$url" test all "${flags[@]}" --dom > "$out/$corpus-dom.jsonl"
  python -B tests/score-scripts.py "$out/$corpus-dom.jsonl" test "${flags[@]}" --detail
  "$out/WinSamples.exe" --scripts "tests/$corpus.tsv" "$out" || exit 1
  node tests/multiscript.cjs "$url" test all "${flags[@]}" --text-renderer "$out" > "$out/$corpus-win.jsonl"
  python -B tests/score-scripts.py "$out/$corpus-win.jsonl" test "${flags[@]}" --detail
done
for corpus in layout renderer followup; do
  node tests/multiscript.cjs "$url" test all "--$corpus" > "$out/$corpus-canvas.jsonl"
  python -B tests/score-scripts.py "$out/$corpus-canvas.jsonl" test "--$corpus" --detail
done
"$out/WinSamples.exe" --scripts tests/joins.tsv "$out"
node tests/multiscript.cjs "$url" test all --joins --text-renderer "$out" > "$out/joins-win.jsonl"
python -B tests/score-scripts.py "$out/joins-win.jsonl" test --joins --detail
node tests/gdi.cjs "$url" "$out"
```

Each renderer uses the same text, family, pixel size and grid specification. Origins use each API's own anchor. Only the PNG and selected mode reach the reader. Reusing sentences across renderers does not create new independent samples.

[layout.tsv](layout.tsv) is the original 36-sentence regression. [renderer.tsv](renderer.tsv) was the first independent set of 54 sentences and then helped diagnose failures. [joins.tsv](joins.tsv) exercises 30 Calibri lines, including ligatures and longer text. [followup.tsv](followup.tsv) was kept separate until the second solver freeze. See the [v0.5.1 report](../docs/gdi.md) for the distinct first runs and reruns. Score first choices, including spaces, punctuation and accents. A correct alternative remains a first-choice error.

The GDI UI test covers a mixed-renderer image, manual font restrictions, cancellation, alternative alignment, individual edits in joined letters, cropped edges, undo and missing, corrupt or stalled calibration data. For 72 additional controls, keep the same text and geometry. Switch to the wrong script for each original image, then use the correct script on images drawn in three uncalibrated fonts. Both sets should return an uncertain result.

```sh
awk 'BEGIN { FS=OFS="\t" } NR>1 { $3=($5==3?"Verdana":$5==4?"Times New Roman":"Tahoma") } 1' \
  tests/layout.tsv > "$out/outsiders.tsv"
"$out/WinSamples.exe" --scripts "$out/outsiders.tsv" "$out"
node tests/gdi.cjs "$url" "$out" --controls
```

To check contrast sensitivity, pass optional foreground and background grayscale levels to the Windows generator. Use separate directories to keep the default fixtures intact. These runs reuse the 36 layout sentences.

```sh
for colors in "0 255" "230 28" "76 245" "95 226"; do
  read -r fg bg <<< "$colors"
  dir="$out/gray-$fg-$bg"
  "$out/WinSamples.exe" --scripts tests/layout.tsv "$dir" "$fg" "$bg" || exit 1
  node tests/multiscript.cjs "$url" test all --layout --text-renderer "$dir" > "$dir/result.jsonl"
  python -B tests/score-scripts.py "$dir/result.jsonl" test --layout --detail
done
```

### Rebuild the optional GDI calibration

Use Windows x64, .NET Framework 4.8, Node 22.12 or later and Playwright Chromium. The generator measures Arial, Segoe UI and Calibri from the build machine. Run from the root in Git Bash, reusing `out` and `csc` from above.

```sh
"$csc" -nologo -optimize+ -platform:x64 -codepage:65001 "-out:$(cygpath -w "$out/GdiMetrics.exe")" "$(cygpath -w "$PWD/tools/GdiMetrics.cs")"
node tools/build-gdi.cjs "$out/GdiMetrics.exe" "$out/gdi.bin"
sha256sum "$out/gdi.bin" docs/assets/gdi.bin
```

The probe passes synthetic glyph and Calibri cluster measurements to Node through a pipe. It measures all ordered pairs of the 345 single characters at each font and size. The generator reads no sentence manifests. The compressed MRG2 asset contains integer advances, pair adjustments, ink weights and quantized corrections to the local Canvas drawing. The build does not package font files or raster templates. Chromium, font revisions and Windows rendering settings can change the measurements. Re-run the three-source tests before replacing the shipped asset.

### Compare GDI latency with v0.5.0

Use the v0.5.1 runner for both pages. Serve a separate copy of the v0.5.0 `docs` directory on port 8001. A tagged archive is enough. With the same layout PNGs as above, run the older page, the newer page twice, then the older page again. Each invocation opens a fresh browser context and runs one blank warm-up. The runner includes UI and automation time after file selection and stops for either a reading or a rejection.

```sh
mkdir -p "$out/v050"
git archive v0.5.0 docs | tar -x -C "$out/v050"
# Start this in another terminal, with the same value of out.
python -m http.server 8001 --bind 127.0.0.1 --directory "$out/v050/docs"
```

```sh
for pass in old1 new1 new2 old2; do
  site="$url"
  if [[ "$pass" == old* ]]; then site=http://127.0.0.1:8001/; fi
  node tests/multiscript.cjs "$site" test all --layout --text-renderer "$out" > "$out/$pass.jsonl" || exit 1
  python -B tests/score-scripts.py "$out/$pass.jsonl" test --layout || exit 1
done
```

Pool the 72 `ms` values per version. Report the median, the 69th sorted value (nearest-rank P95), and the maximum. Keep the rejection counts alongside the timings.

For the [like-for-like timing comparison](../docs/multilingual.md) run both versions with `node tests/multiscript.cjs "$url" test tw,ja,ko,zh,latin` and score the resulting file with `python -B tests/score-scripts.py FILE test --modes tw,ja,ko,zh,latin`. Use a separate server for v0.4. The optional `--v04` flag maps unsupported proportional inputs to monospaced English for diagnostics. Exclude those cases from the shared-mode comparison.

Run `node tests/modes.cjs "$url" /path/to/regression` after generating the four negative images with the desktop suite below. It checks rejection, script switches, a known accent ambiguity, manual correction, undo and cancellation. Run `python -B tests/test_local_model.py` and `node tests/model-ui.cjs` to exercise the separate local launcher with loopback stubs. Neither needs Ollama. See [Windows script checks](NativeScripts.md) for comparing the Chromium reader against TextRenderer images.

## Desktop regression tests

These tests generate public synthetic images and compare desktop engine output with the generating text. No personal screenshots or recognition logs are included. They require Windows x64, the installed fonts Microsoft YaHei, SimSun, and SimHei, the .NET Framework C# compiler, Git Bash, and an existing Python installation with Pillow. The scripts do not install or download anything.

From the repository root, pass an explicit disposable output directory.

```sh
bash tests/run.sh /path/to/disposable-output
```

The first argument retains its original meaning. An optional second argument selects a suite.

| Suite | Fixtures | Purpose |
| --- | ---: | --- |
| base | 24 | Twelve Pillow images and twelve Windows-rendered equivalents |
| extended | 16 | Six new Windows sentences, six images surrounded by a light bubble and white exterior, four rejection cases |
| all, the default | 40 | Both suites |

The script compiles the current Reader.cs and Adaptive.cs into a test library. It does not test a stale repository-root EXE by default. Generated images, manifests, test executables, results, and process-local TEMP/TMP stay in the supplied directory. The native FreeType DLL is copied beside the test library.

```sh
bash tests/run.sh /path/to/base-output base
bash tests/run.sh /path/to/extended-output extended
```

All expected text must match exactly. All four negative fixtures must produce no text. The evaluator exits nonzero on a mismatch, missing or duplicated results, malformed records, a renderer failure, or a compilation error. The 21px SimHei case in each Windows text group exercises the distinction between font size and actual character advance.

The negative set contains seeded random mosaic values, a JPEG-compressed version of that image, a blank image, and a solid covered region. Four examples are too few to establish a general rejection rate. The JPEG case checks that this specific unsupported input does not create a text guess.

## Compare a previously built assembly

An existing Windows EXE or DLL can be selected explicitly. Use an absolute path. Its native dependencies must already be beside that assembly.

```sh
MOSAIC_READER_ASSEMBLY=/path/to/previous/MosaicReader.exe MOSAIC_READER_REPORT_ONLY=1 bash tests/run.sh /path/to/comparison-output all
```

Report-only mode permits text mismatches so historical versions can be measured. Structural problems, process failures, or invalid manifests still fail. Omit report-only mode to enforce the same strict assertions against a chosen release binary.

To rescore generated results without rerunning recognition, run this in their output directory.

```sh
python /path/to/repository/tests/score.py results.tsv   hold.tsv independent.tsv extra.tsv bubbles.tsv negative.tsv
```

## Interpretation

CER is total character edit distance divided by the number of expected characters. It includes substitutions, insertions, and deletions. Rejected positive fixtures count as deletions rather than disappearing from the denominator. CER can exceed 100% if many characters are inserted. A negative-only group has no expected characters, so its CER is reported as unavailable and false acceptances are counted separately.

Each group also reports exact sentence matches, rejected inputs, edit count, character count, and median per-image elapsed time. The measured interval is Engine.Run. It excludes image file decoding, process startup, engine construction, and UI work. It includes parameter search and font-template work performed during Run. Cache state can differ across images in the same process. Timings from one run are descriptive and do not establish a stable performance percentage.

## Observed local regression run

On 2026-12-16, the development-engine run passed 40/40 assertions. The positive groups were 12/12 Pillow, 12/12 Windows, 6/6 additional Windows text, and 6/6 bubble images. Each positive group had zero character edits. All four rejection fixtures returned no text. Per-group medians were approximately 184, 638, 656, 668, and 0 ms, respectively.

An earlier comparison with the 0.3 binary used the same base images and edit-distance function. Its Pillow group was 12/12 with 0/87 edits. Its Windows group was 11/12 with 2/87 edits, a 2.30% CER. An earlier draft incorrectly reported 3/87; rescoring the saved baseline with the same scorer confirms two substitutions. The improved engine produced 12/12 and 0/87 edits in both groups. These are small local regression results.

Despite the historical name hold, these sentences have been inspected and used while developing the matcher. The added sentences and bubble images were also used to debug the current background handling. They are regression fixtures, not a fresh held-out test set. A future accuracy claim needs new text and rendering conditions fixed before the implementation is tuned, preferably with another machine and independent real captures. Their expected text exists only in test manifests and is never loaded by the application.


## Packaged Windows release verification

The Windows v0.4.0 ZIP was extracted and its EXE was selected with MOSAIC_READER_ASSEMBLY. This separate run passed all 40 assertions again.

| Group | Exact | Edits / reference characters | Rejected | Median Engine.Run time |
| --- | ---: | ---: | ---: | ---: |
| Pillow | 12/12 | 0/87 | 0 | 164.0 ms |
| Windows TextRenderer | 12/12 | 0/87 | 0 | 1041.0 ms |
| Additional Windows text | 6/6 | 0/43 | 0 | 609.5 ms |
| Bubble backgrounds | 6/6 | 0/43 | 0 | 579.5 ms |
| Negative fixtures | 4/4 empty outputs | 0/0, CER unavailable | 4 | 0.0 ms |

The extracted EXE SHA256 is baf6da85e6415811ed3011589d5c68a2558f1cff28f039d695a5a8c17de53e67. These timings belong to the packaged-build run; the earlier development-run timings above remain a separate observation. In particular, the packaged Windows-rendered group was slower than the development run. No uniform performance gain across versions or workloads is established.

All 40 tests here execute the Windows engine. The project also includes macOS and Linux desktop ports. These Windows recognition results do not establish their accuracy, latency, GUI behavior, or feature parity. Consult the platform instructions and use platform-native tests for those builds.

The newly frozen 24-image challenge is documented in [challenge.md](challenge.md). See [browser evaluation](../docs/browser.md) and [the browser test runner](browser.cjs) for the separately evaluated web path. Browser evidence should be interpreted within its own renderer, font, and timing definitions.
