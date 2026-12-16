<div align="center">

# MosaicReader

[![Try in browser](docs/badges/web.svg)](https://shiaoming123.github.io/MosaicReader/) [![Windows preview v0.4.0](docs/badges/release.svg)](https://github.com/Shiaoming123/MosaicReader/releases/tag/v0.4.0) [![Desktop builds](https://github.com/Shiaoming123/MosaicReader/actions/workflows/desktop.yml/badge.svg?branch=main)](https://github.com/Shiaoming123/MosaicReader/actions/workflows/desktop.yml) [![Apache 2.0 license](docs/badges/license.svg)](LICENSE)

**Pixelate the candidates. Compare them with the screenshot.**

[Try it in your browser](https://shiaoming123.github.io/MosaicReader/) · [Windows](https://github.com/Shiaoming123/MosaicReader/releases/tag/v0.4.0) · [macOS / Linux](https://github.com/Shiaoming123/MosaicReader/releases/tag/v0.4.0) · [Explore 24 results](https://shiaoming123.github.io/MosaicReader/#results)

English · [简体中文](README.zh-CN.md)

[![Open MosaicReader. Beneath the blocks, what remains?](docs/assets/preview-en.png)](https://shiaoming123.github.io/MosaicReader/)

</div>

MosaicReader estimates text in regularly pixelated screenshots on your device. It searches for the font, size and grid, renders possible characters, and compares their pixelated shapes with the image. Click a character to inspect the evidence, select an alternative, undo a change or copy the corrected text.

**Try [this example](https://shiaoming123.github.io/MosaicReader/#case-20) first.** The Windows preview read the Chinese name 周未然 correctly. The browser mistook the first character 周 for 芮. Highlighted differences show exactly where the estimate failed. You can run the same image on your own device.

## Start with one image

| Version | Best for | Requirements |
|---|---|---|
| [Web app](https://shiaoming123.github.io/MosaicReader/) | Trying a sample, cropping a region, choosing a local font or block size | A current browser. No account or API key |
| [Windows x64 · v0.4.0](https://github.com/Shiaoming123/MosaicReader/releases/tag/v0.4.0) | Offline work with common Chinese fonts on Windows | Extract the 1.53 MiB ZIP. Keep `freetype.dll` beside the executable |
| [macOS / Linux · v0.4.0](https://github.com/Shiaoming123/MosaicReader/releases/tag/v0.4.0) | Chinese text using local system fonts | Choose ARM64 or x64. The runtime is included |

1. Open the [interactive sample](https://shiaoming123.github.io/MosaicReader/#demo). Switch between 4, 6 and 8 px blocks. Drag the divider to reveal the known source text.
2. Select **Analyze this image** to run recognition on the pixelated canvas. The sample preselects its font and searches for size and grid. For your own images, start with an original-size PNG.
3. Click a character in the result. The viewer highlights the corresponding blocks beside a list of alternatives. The screenshot below shows 修. If an image is rejected, crop to a single line or choose the original font.

[![Browser review screen with matching regions and alternative characters](docs/assets/workspace-en.png)](https://shiaoming123.github.io/MosaicReader/#case-06)

The web app and all v0.4 desktop builds offer English, 简体中文, 繁體中文, 日本語 and 한국어 interfaces. **Recognition focuses on Simplified Chinese.** Experimental browser modes cover Traditional Chinese, Japanese, Korean and monospaced English. Coverage varies by script.

## How much did it read?

We generated 24 Simplified Chinese images with Windows TextRenderer, totaling 201 characters. Eight images per font span 16–24 px text and 3–8 px square mean blocks. All runs used automatic settings. The table reports the initial, unedited text.

| Same input images | Microsoft YaHei | SimSun | SimHei | Exact | Wrong / rejected | Character error rate |
|---|---:|---:|---:|---:|---:|---:|
| Windows v0.3.0 | 8/8 | 8/8 | 5/8 | 21/24 | 2 / 1 | 9.95% |
| **Windows v0.4.0** | **8/8** | **8/8** | **8/8** | **24/24** | **0 / 0** | **0%** |
| Web · Chromium 151 | 8/8 | 8/8 | 3/8 | 19/24 | 2 / 3 | 15.92% |

[![The browser missed five SimHei examples. Explore each original image and the two outputs](docs/assets/proof-en.png)](https://shiaoming123.github.io/MosaicReader/#case-20)

| Replay | Source settings | Known text | Initial browser output |
|---|---|---|---|
| [06 · Exact](https://shiaoming123.github.io/MosaicReader/#case-06) | Microsoft YaHei 21 px, 7 × 7 | 木匠正在修纸风筝 | 木匠正在修纸风筝 |
| [20 · Wrong](https://shiaoming123.github.io/MosaicReader/#case-20) | SimHei 19 px, 6 × 6 | 周未然打算周末出门 | **芮**未然打**蓉吉**末**绂**门 |
| [17 · Rejected](https://shiaoming123.github.io/MosaicReader/#case-17) | SimHei 16 px, 3 × 3 | 这张票不能再使用 | No text returned |

**These are controlled results.** The sentences are synthetic and the font families are familiar to the engines. On a separate set drawn with Pillow, the browser got only 6 of 12 sentences right. Rejected positive images count as deletions in the character error rate. Private screenshots without ground truth are excluded.

- On the same machine and input order, the Windows engine median fell from 911.5 ms to 594 ms per image, about 35% less time. This excludes program startup and image decoding.
- The browser median was 920 ms from file selection to an available result after loading the site. This interval includes decoding, UI updates and test overhead.
- On 40 additional regression images, the Windows ZIP read all 36 text images correctly. The browser got 27 of 36 right. Both returned no text for all four negative examples.

[Windows evaluation](docs/evaluation.md) · [Browser evaluation](docs/browser.md) · [Reproduce the challenge](tests/challenge.md) · [Regression tests](tests/README.md)

## What survives pixelation?

Average a 24 × 24 glyph in 6 × 6 blocks and just 16 numbers remain. A block with more of a dark stroke inside it tends to be darker. Try the three characters 宁, 字 and 守 to see how their block averages differ.

[![Compare three character shapes with the observed brightness grid](docs/assets/how-en.png)](https://shiaoming123.github.io/MosaicReader/#how)

In screenshots, a block can straddle two characters and text rarely starts exactly on the grid. The matcher locates regular blocks, estimates geometry and scores adjacent glyphs together. Simplified Chinese ranking can use frequency statistics derived from the [jieba](https://github.com/fxsjy/jieba) dictionary. Dotted characters in the web app offer optional context suggestions.

**A fluent sentence can still be wrong.** The matching error measures pixel differences. It cannot tell you the probability that a sentence is correct. Resizing, JPEG compression, unfamiliar fonts, blur or coarse blocks can produce mistakes and rejections. Solid opaque fills leave no glyph pattern for this method to match.

## What stays on the device?

The site downloads static code, font subsets, frequency data and public test images. Your own screenshots and local font files stay in the current browser. The app stores only your interface language preference in local storage. Copying writes to the system clipboard. [Offline checks](docs/browser.md) observed no additional HTTP requests during import, recognition, editing and replay. Reloading the page may require a connection.

The Windows preview works offline. Neither client needs a GPU, model files or a cloud account. Only inspect material you are authorized to view. Before sharing a screenshot, cover sensitive text with an opaque fill, export a flattened image and reopen it to check the result.

## Desktop notes

<details>
<summary><b>Windows setup and shortcuts</b></summary>

Use Windows x64 with .NET Framework 4.8 and the relevant Chinese fonts. The preview is unsigned. Compare the ZIP against `SHA256SUMS.txt` on the release page. Open `MosaicReader.exe` and choose the bundled [sample.png](docs/sample.png). Expect three lines starting with 春天到了去看海.

![Windows preview reviewing three lines of synthetic Chinese text](docs/en.png)

| Action | Shortcut |
|---|---|
| Open or paste | `Ctrl + O` or `Ctrl + V`. You can also drop a file |
| Select a character | Click it or use the left and right arrows |
| Correct or undo | Choose an alternative or type a character and press Enter. Undo with `Ctrl + Z` |
| Copy | `Ctrl + C` includes edits and line breaks |
| Inspect | Scroll to zoom, drag to pan, double-click to fit |

The adaptive path tries Microsoft YaHei, SimSun and SimHei, 16–24 px text and 3–8 px square blocks. It retains the original 21 px YaHei and 7 px fallback.

</details>

<details>
<summary><b>macOS and Linux previews</b></summary>

- Choose Apple Silicon or Intel on macOS. Extract and open `MosaicReader.app`. The app has an ad hoc signature and no Apple notarization, so macOS may block the first launch.
- Linux requires X11 or XWayland and a Chinese font. On Ubuntu, `sudo apt install fonts-noto-cjk` installs one. Extract the tar.gz and run `./MosaicReader`.
- Open the platform-specific `sample.png`. Expect 春天到了去看海. The image limit is 16 megapixels. Set `MOSAIC_FONT` to a local Chinese font file to override the default.
- v0.4.0 lacks the Windows GDI and legacy fallback paths, drag and drop, and image paste. The Windows measurements above do not cover these platforms. Font mismatches can yield no results. Each file is limited to 64 MiB. Press Alt + L to switch interface languages.

</details>

## Run and build

The website uses native JavaScript modules. Run the following from the repository root and open [localhost](http://127.0.0.1:8000/). No npm build is required.

```sh
python -m http.server 8000 --bind 127.0.0.1 --directory docs
```

On Windows, the first command invokes the system .NET Framework compiler. Pass an optional executable output path to `build.cmd` to change the default location. Python is only needed for the packaging step.

```bat
src\build.cmd
python src\package-windows.py MosaicReader.exe dist
```

macOS and Linux builds need the .NET 10 SDK. Run `bash desktop/package.sh osx-arm64` on the corresponding architecture. The other targets are `osx-x64`, `linux-x64` and `linux-arm64`. Linux build tests also require xvfb and xauth. See the [desktop workflow](.github/workflows/desktop.yml).

## Contribute

[Report a reproducible issue](https://github.com/Shiaoming123/MosaicReader/issues) with OS, font, original image dimensions, block size, expected text and actual output. Reproduce the issue with synthetic text to keep private content out of the tracker. For matcher changes, include errors, rejections and timing differences.

Related work includes [UnPixel](https://github.com/oioio-space/unpixel), [Unredacter](https://github.com/bishopfox/unredacter) and [Depix](https://github.com/spipm/Depixelization_poc). The [roadmap](docs/roadmap.md) covers optional models, remote APIs and script support. The [Rust and C# comparison](bench/results.md) measures a single candidate-scoring kernel.

Original project code is available under the [Apache License 2.0](LICENSE). See [NOTICE](NOTICE) and [third-party licenses](THIRD_PARTY.md) for the separate terms covering fonts, FreeType, jieba data and other dependencies.
