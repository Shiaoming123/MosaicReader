# Desktop regression tests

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
