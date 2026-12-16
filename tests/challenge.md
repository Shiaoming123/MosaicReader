# Frozen post-development challenge

This challenge was designed after the desktop 0.4 engine changes had been fixed. Its 24 sentences were written before running either binary. The engine was not adjusted in response to these results. The public source is [challenge.py](challenge.py). All names are synthetic.

The set contains eight sentences per Windows font, Microsoft YaHei, SimSun, and SimHei. Each group uses pixel sizes 16, 17, 18, 19, 20, 21, 22, and 24. Mosaic blocks range from 3 to 8 pixels. Cases include negation, names, instructions, and unusual combinations. Windows TextRenderer generates the images through the existing WinSamples.cs, which applies uniform mean pixelation. A boundary check confirmed that every image contains the complete rendered ink.

This is a small newly frozen challenge, not an independent real-world dataset. The rendering pipeline and font families are familiar from the regression suite. It does not measure JPEG robustness, unknown fonts, mixed scripts, handwriting, or arbitrary chat captures. Once published, it should be treated as a regression fixture. Future tuning against these sentences invalidates its status as a fresh challenge.

## Reproduce

Use Git Bash on Windows with existing .NET Framework, Python, Pillow, and the three fonts. No downloads are required. Supply a dedicated output directory and existing old/new assemblies with their native libraries beside them.

```sh
root=/path/to/MosaicReader
out=/path/to/disposable-challenge
old=/path/to/0.3/MosaicReader.exe
new=/path/to/0.4/MosaicReader.exe
mkdir -p "$out/tmp"
cd "$out"
export TEMP="$(cygpath -w "$PWD/tmp")" TMP="$(cygpath -w "$PWD/tmp")"
csc=/c/Windows/Microsoft.NET/Framework64/v4.0.30319/csc.exe
for tool in WinSamples eval; do
 "$csc" -nologo -platform:x64 -optimize+ -codepage:65001 "-out:$tool.exe" "$(cygpath -w "$root/tests/$tool.cs")"
done
python "$root/tests/challenge.py" generate
./WinSamples.exe challenge challenge-source
python "$root/tests/challenge.py" check-bounds
inputs="$(cut -f1 challenge.tsv | paste -sd,)"
./eval.exe "$old" "$inputs" > old.tsv
./eval.exe "$new" "$inputs" > new.tsv
python "$root/tests/challenge.py" summarize old.tsv
python "$root/tests/challenge.py" summarize new.tsv
```

The old/new processes should run sequentially when measuring time. Each results row contains the image name, recognized text, milliseconds, estimated font, and pixel mismatch. The existing generic scorer also accepts this manifest.

```sh
python "$root/tests/score.py" old.tsv challenge.tsv --report-only
python "$root/tests/score.py" new.tsv challenge.tsv --report-only
```

Generation does not recognize or score an image. The frozen text is confined to test fixtures and is never loaded into the application dictionary.

## Observed accuracy

The 2026-12-16 local run compared the released 0.3 binary with the 0.4 desktop build.

| Font | 0.3 exact | 0.3 edits / characters | 0.3 CER | 0.3 rejected | 0.4 exact | 0.4 CER | 0.4 rejected |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Microsoft YaHei | 8/8 | 0/66 | 0.00% | 0 | 8/8 | 0.00% | 0 |
| SimSun | 8/8 | 0/67 | 0.00% | 0 | 8/8 | 0.00% | 0 |
| SimHei | 5/8 | 20/68 | 29.41% | 1 | 8/8 | 0.00% | 0 |
| Total | 21/24 | 20/201 | 9.95% | 1 | 24/24 | 0.00% | 0 |

CER uses the same edit-distance function as the main regression scorer. Rejected positive images contribute deletions. It is computed over all 201 expected characters, not only recognized images. The three original failure cases included a complete refusal and two misread strings in SimHei. The successful 0.4 results include all negation and synthetic-name cases.

Binary SHA256 identities for the measured builds are:

- 0.3 — 25d6a22863628aa4d81a33f6e20ff396cdf873931df63a5720aeb8ad6e5c66d0
- 0.4 development comparison — ed2724ad20fad01327eb72b98017f397b71da33185da7b5866f78cedea04e639
- 0.4 EXE extracted from the Windows ZIP — baf6da85e6415811ed3011589d5c68a2558f1cff28f039d695a5a8c17de53e67

The serial follow-up timing run used the comparison builds above. The packaged Windows build was tested separately after integration. Recognition text and error counts were identical to the first run.

| Group | 0.3 median | 0.4 development median | 0.3 total | 0.4 development total |
| --- | ---: | ---: | ---: | ---: |
| Microsoft YaHei | 841.5 ms | 595.0 ms | 6089 ms | 4773 ms |
| SimSun | 864.0 ms | 617.0 ms | 5500 ms | 4729 ms |
| SimHei | 1220.5 ms | 586.0 ms | 10698 ms | 6076 ms |
| Total | 873.0 ms | 604.5 ms | 22287 ms | 15578 ms |

A second sequential comparison used the EXE extracted from the final Windows ZIP. It again produced 21/24 exact sentences for 0.3 and 24/24 for 0.4, with the same 20/201 versus 0/201 character edits and one versus zero rejections.

| Group | 0.3 repeat median | 0.4 packaged median | 0.3 repeat total | 0.4 packaged total |
| --- | ---: | ---: | ---: | ---: |
| Microsoft YaHei | 1070.0 ms | 564.0 ms | 8615 ms | 4466 ms |
| SimSun | 818.0 ms | 615.0 ms | 6020 ms | 4759 ms |
| SimHei | 1399.0 ms | 588.5 ms | 11433 ms | 6865 ms |
| Total | 911.5 ms | 594.0 ms | 26068 ms | 16090 ms |

These two comparison rounds use the same frozen images. Their timings should remain separate because machine load and cache behavior vary between runs. They support reporting the measured recognition interval, not an upload-to-result or whole-operation time.

The engine-run timing excludes file decoding, engine construction, process startup, and UI rendering. It includes parameter estimation, font work performed within Run, and candidate-sequence decoding. Cache state carries between images within one process. Local single-run timing is descriptive and is not a speed guarantee.

## Candidate coverage

The optional exporter reads the public engine's existing per-character options list. It does not insert ground-truth text into recognition. Every 0.4 output in this challenge had one line with the correct number of character slots, so all 201 expected positions were comparable. Candidate exports from the development build and the EXE extracted from the final ZIP were byte-for-byte identical, so the coverage table applies to both measured builds.

| Pixel candidate list | Correct expected characters present |
| --- | ---: |
| First candidate | 199/201, 99.00% |
| First 3 candidates | 200/201, 99.50% |
| First 5 candidates | 200/201, 99.50% |
| First 10 candidates | 201/201, 100.00% |

This is an oracle coverage measure for the chosen geometry and pixel candidates. It is not the expected accuracy of a language model. The application already selected the correct complete text in every challenge image, so this set demonstrates no remaining sentence-level gain for an optional model. Cases with wrong character count, wrong font detection, or a missing true candidate would require other improvements.

To reproduce the candidate measurement:

```sh
python "$root/tests/challenge.py" candidate-source
"$csc" -nologo -platform:x64 -optimize+ -codepage:65001 CandidateDump.cs
./CandidateDump.exe "$new" challenge.tsv > candidates.tsv
python "$root/tests/challenge.py" coverage candidates.tsv
```

Rejected images or outputs with multiple lines or a different number of slots are marked unusable. Their expected characters remain in the overall coverage denominator and contribute no hits. Coverage within usable positions is reported separately to expose segmentation failures.


## Platform scope

All images and results above were generated and evaluated on Windows. The project has macOS and Linux desktop ports, but this challenge has not been executed on those platforms. Font availability, native rasterization, supported UI features, and performance need separate verification. The browser path is documented separately in [browser evaluation](../docs/browser.md), with [browser.cjs](browser.cjs) providing its test entry point.
