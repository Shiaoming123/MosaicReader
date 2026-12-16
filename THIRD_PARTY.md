# Third-party notices

This software is based in part on the work of the FreeType Team. Portions of this software are copyright © 2023 The FreeType Project (www.freetype.org). All rights reserved.

* [FreeType 2.13.2](https://freetype.org/), distributed under the [FreeType Project License](FTL.txt). The unmodified x64 binary comes from the [freetype-py 2.5.1 Windows wheel](https://pypi.org/project/freetype-py/2.5.1/#files), member `freetype/libfreetype.dll`, renamed to `freetype.dll`. The Python binding is not included.
* SHA-256 of the wheel: `0b7f8e0342779f65ca13ef8bc103938366fecade23e6bb37cb671c2b8ad7f124`
* SHA-256 of the DLL: `090038852d6eb0dc75569f31fb92d6c98e829ca2639c9b6e8d8808032f9a7003`
* [jieba 0.42.1](https://pypi.org/project/jieba/0.42.1/) under [MIT](LICENSE-jieba.txt). The file `src/words.bin` contains aggregated statistics derived from `jieba/dict.txt`. Rebuild by running `python dict.py words.bin` beside a copy of the upstream dictionary. No Python runtime or jieba runtime is included.
* Microsoft YaHei, SimSun and SimHei are read from the local Windows installation. No font files are distributed.
