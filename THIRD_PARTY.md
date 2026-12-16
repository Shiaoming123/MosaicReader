# Third-party notices

MosaicReader's own code is released under the [Apache License 2.0](LICENSE). See [NOTICE](NOTICE) for attribution. The components below retain their own licenses. Each distribution contains the notices for the components it ships.

## Shared language statistics

- [jieba 0.42.1](https://pypi.org/project/jieba/0.42.1/) under [MIT](docs/assets/jieba.txt). `src/words.bin` contains aggregated statistics derived from `jieba/dict.txt`. To regenerate the statistics, run `python dict.py words.bin` alongside a copy of the upstream dictionary. The browser's `docs/assets/vocab.bin` uses a compact subset built by `tests/web-assets.py`. No Python interpreter or jieba runtime ships in the application.

## Windows

This software is based in part on the work of the FreeType Team. Portions of this software are copyright © 2023 The FreeType Project (www.freetype.org). All rights reserved.

- [FreeType 2.13.2](https://freetype.org/) uses the [FreeType Project License](FTL.txt). The unmodified x64 binary comes from the [freetype-py 2.5.1 Windows wheel](https://pypi.org/project/freetype-py/2.5.1/#files), member `freetype/libfreetype.dll`, renamed to `freetype.dll`. The Python binding is excluded.
- Wheel SHA-256 `0b7f8e0342779f65ca13ef8bc103938366fecade23e6bb37cb671c2b8ad7f124`
- DLL SHA-256 `090038852d6eb0dc75569f31fb92d6c98e829ca2639c9b6e8d8808032f9a7003`
- Microsoft YaHei, SimSun and SimHei are read from Windows. Their font files are never included in the project.

## Browser

- `reader.woff2` is a regular-weight subset of [Noto Sans SC](https://github.com/google/fonts/tree/6c1dbe27dcf7d817d4b62cec033ba77fa8e2a5ec/ofl/notosanssc) under the [SIL Open Font License 1.1](docs/assets/OFL.txt). Adobe holds the upstream font copyright. The input variable font has SHA-256 `a3041811a78c361b1de50f953c805e0244951c21c5bd412f7232ef0d899af0da`. The application uses the CSS alias Reader SC.
- `inter.woff2` is a Latin and punctuation subset of [Inter Variable](https://github.com/rsms/inter/blob/353b61b9f4430d5f420d56605a6e7993e0941470/docs/font-files/InterVariable.woff2) under the [SIL Open Font License 1.1](docs/assets/inter-license.txt). Original file SHA-256 `693b77d4f32ee9b8bfc995589b5fad5e99adf2832738661f5402f9978429a8e3`.
- Both subsets are produced by [tests/web-assets.py](tests/web-assets.py). System fonts or local fonts selected by the visitor stay on the visitor's device.
- `gdi.bin` contains measurements and relative corrections produced by the [Windows calibration tools](tests/README.md#rebuild-the-optional-gdi-calibration) for regular Arial, Segoe UI and Calibri. The browser draws the letters using locally available fonts. The asset contains no font files, outlines or per-character bitmaps.

## macOS and Linux

The portable builds use [Avalonia](desktop/licenses/Avalonia.txt) and [Tmds.DBus](desktop/licenses/Tmds.DBus.txt). The [packaging script](desktop/package.sh) also includes .NET, SkiaSharp and HarfBuzzSharp licenses and upstream third-party notices from the installed SDK and restored packages. The exact package references are in [MosaicReader.csproj](desktop/MosaicReader.csproj).
