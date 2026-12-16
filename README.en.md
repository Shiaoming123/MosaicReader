# MosaicReader

**Estimate Chinese text in pixelated screenshots locally, then review each character.**

[简体中文](README.md) · English

## macOS and Linux preview

[Download v0.3.1](https://github.com/Shiaoming123/MosaicReader/releases/tag/v0.3.1) for ARM64 or x64. Includes the .NET runtime.

- macOS users should extract the Apple Silicon (osx-arm64) or Intel (osx-x64) ZIP and open MosaicReader.app. Ad hoc signed, without Apple notarization. macOS may block first launch.
- Linux requires X11 or XWayland and Chinese fonts. On Ubuntu use `sudo apt install fonts-noto-cjk`. Extract the tar.gz, enter the directory and run `./MosaicReader`.
- Open the bundled sample.png and expect “春天到了去看海”. Edit text, choose candidates and copy the result. Images are limited to 16 megapixels.
- Uses local macOS Chinese fonts or Linux Noto CJK. Set `MOSAIC_FONT` to a Chinese font file to override. Different fonts can produce incorrect or empty results, including for the Windows sample below. GDI, legacy fallback, image paste and drag-and-drop are Windows only.
- Build with .NET 10 SDK using `bash desktop/package.sh osx-arm64` on the matching architecture. Other targets are osx-x64, linux-x64 and linux-arm64. Linux tests require xvfb and xauth.

## Windows preview

Windows x64 · Offline processing · Simplified Chinese recognition · Experimental automatic calibration

MosaicReader renders candidate text, applies mean pixelation, and compares the resulting blocks with the screenshot. It helps investigate information retained by pixelated text and inspect images you are authorized to read. Image quality and rendering details affect the output. Review each character before using a result.

[Download Windows x64 preview](https://github.com/Shiaoming123/MosaicReader/releases/tag/v0.3.0) · [Sample PNG](docs/sample.png) · [Tests](docs/evaluation.md)

![MosaicReader — en](docs/en.png)

[Quick start](#quick-start) · [Supported inputs](#supported-inputs) · [How it works](#how-it-works) · [Build](#build-from-source) · [Roadmap](docs/roadmap.md)

## Features

- Open, drop, or paste an image for local processing.
- Search for the mosaic grid, font, font size, and text position.
- Select a character to locate its source blocks and inspect alternatives.
- Replace characters, undo corrections, and copy the revised text.
- Inspect initial pixel candidates and matching errors.
- Switch between Simplified Chinese and English interface text.

**Interface languages and recognition languages are separate. The current character set and language statistics focus on Simplified Chinese.**

## Quick start

1. Download the Windows x64 archive from this repository's Releases.
2. Extract the complete archive, keeping `MosaicReader.exe` and `freetype.dll` together.
3. Run `MosaicReader.exe` and open an original-size PNG screenshot.
4. Select characters to review alternatives, make corrections, and copy the result.

Requires Windows x64, .NET Framework 4.8, and the relevant locally installed Chinese fonts. No Python installation, GPU, or internet connection is required for normal use. Release binaries are unsigned.

| Action | Control |
| --- | --- |
| Open an image | Open button or `Ctrl + O` |
| Paste an image | Paste button or `Ctrl + V` |
| Select a character | Click text or use left/right arrow keys |
| Correct text | Click a candidate or enter a single replacement character |
| Undo | Undo button or `Ctrl + Z` |
| Copy all text | Copy button or `Ctrl + C`, including corrections and original line breaks |
| Inspect the image | Scroll to zoom, drag to pan, double-click to reset |

Copying writes to the Windows clipboard. Images and corrections remain in the current process. Copy any results you want to keep before closing the window.

## Supported inputs

Automatic calibration is experimental. These ranges describe the search space, not guaranteed recognition for every combination.

| Property | Current scope |
| --- | --- |
| Text | Horizontal dark text on a light background, primarily Simplified Chinese |
| Fonts | Locally installed Microsoft YaHei, SimSun, and SimHei |
| Font size | 16–24 pixels |
| Blocks | 3–8 pixel square mean-pixelation blocks |
| Compatibility path | Original 21-pixel Microsoft YaHei / 7-pixel block matcher |
| Interface | Simplified Chinese and English |

Use an unscaled PNG and crop unrelated interface elements. JPEG artifacts, resizing, blur, other filters, unknown fonts, and mixed layouts may cause errors or rejection. Solid-color coverage cannot be reversed by this pixel-matching approach.

A fluent sentence can still be wrong. Matching error measures the difference between simulated and observed blocks. It is not an accuracy percentage. Language statistics can change the top pixel candidate, so alternatives remain available for review.

## How it works

```mermaid
flowchart LR
    A[Original-size image] --> B[Detect grid and text lines]
    B --> C[Search font, size, and position]
    C --> D[Render and pixelate candidates]
    D --> E[Match shared blocks and rank with language statistics]
    E --> F[Estimated text and alternatives]
    F --> G[Review and correct]
```

Character widths do not need to divide evenly into the block size. The adaptive path tracks positions across the line so adjacent characters can explain shared boundary blocks. Language statistics rank adjacent-character combinations. The current version does not bundle a large language model or download model weights.

### Evaluation

Twelve held-out sentences rendered two ways. Synthetic inputs use fonts and rendering methods close to those available to the matcher. Real screenshots may perform differently.

| Renderer | Exact / 整句正确 | CER / 字符错误率 | Median |
|---|---:|---:|---:|
| Pillow | 12/12 | 0% | 160 ms |
| Windows | 11/12 | 2.30% | 824.5 ms |

[评测方法与失败样例 / Evaluation](docs/evaluation.md) · [Rust vs C#](bench/results.md)

## Build from source

On Windows x64 with .NET Framework 4.8, run this command from the repository root.

```bat
src\build.cmd
```

The script uses the system C# compiler and writes `MosaicReader.exe` to the repository root. The adaptive renderer uses `freetype.dll` and reads fonts supplied by the local Windows installation. Preprocessed frequency data is included, so a normal build does not need to regenerate it.

Frequency data comes from the [jieba](https://github.com/fxsjy/jieba) dictionary. The application uses preprocessed character and adjacent-character frequencies. It does not currently integrate the jieba segmentation runtime. See the [jieba notice](LICENSE-jieba.txt) and [FreeType license](FTL.txt) for dependency terms. See [third-party notices](THIRD_PARTY.md). No open-source license has been selected for the project code.

## FAQ

**Why does recognition fail on another screenshot?** Font rendering, crop position, spacing, and the pixelation algorithm all change the blocks. Preserve the original image dimensions, avoid additional compression, then inspect the detected parameters and character candidates.

**Does it read English, Japanese, or Traditional Chinese?** The current character set and language statistics primarily target Simplified Chinese. Other scripts need additional glyphs, language scoring, and independent evaluation. An English interface does not establish English recognition support.

**Could it become a website or online service?** Yes, through further engineering. The current deliverable is a Windows desktop application. Browser-local and server-side processing have different costs. See the [roadmap](docs/roadmap.md).

**Could it use a local model?** A small model could rank pixel-supported alternatives and verify full sentences through re-pixelation. No model is currently bundled. The [roadmap](docs/roadmap.md) describes options and acceptance criteria.

## References and contributions

Related work includes [UnPixel](https://github.com/oioio-space/unpixel), [Unredacter](https://github.com/bishopfox/unredacter) and [Depix](https://github.com/spipm/Depixelization_poc), which demonstrate rendering-based approaches to pixelated text. README organization takes inspiration from [LocalSend](https://github.com/localsend/localsend), with clear download, usage, build, and contribution sections.

For reproducible reports, include your OS version, font, original image dimensions, known pixelation method, and actual versus expected output. Prefer synthetic examples and inspect attachments for private content. Algorithm changes should include failure cases and results on separate evaluation data.
