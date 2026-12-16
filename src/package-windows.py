"""Package the Windows preview without collecting unrelated files from the build directory."""
from hashlib import sha256
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
import argparse

root = Path(__file__).resolve().parents[1]
parser = argparse.ArgumentParser()
parser.add_argument('exe', type=Path, help='Optimized x64 MosaicReader.exe')
parser.add_argument('output', type=Path, help='Directory for the ZIP and SHA256SUMS.txt')
args = parser.parse_args()
args.output.mkdir(parents=True, exist_ok=True)
archive = args.output / 'MosaicReader-v0.5.0-windows-x64.zip'
dll = root / 'freetype.dll'
if sha256(dll.read_bytes()).hexdigest() != '090038852d6eb0dc75569f31fb92d6c98e829ca2639c9b6e8d8808032f9a7003':
    raise ValueError('Unexpected FreeType DLL. Verify its provenance before packaging.')

files = {
    'MosaicReader.exe': args.exe,
    'freetype.dll': dll,
    'sample.png': root / 'docs' / 'sample.png',
    'LICENSE': root / 'LICENSE',
    'NOTICE': root / 'NOTICE',
    'FTL.txt': root / 'FTL.txt',
    'LICENSE-jieba.txt': root / 'docs' / 'assets' / 'jieba.txt',
    'THIRD_PARTY.md': root / 'THIRD_PARTY.md',
}

start = """MosaicReader 0.5.0 · Windows x64 preview

解压整个文件夹后运行 MosaicReader.exe，保留同目录下的 freetype.dll。
打开 sample.png 核对三行合成文字。右下角可切换简中、繁中、英文、日文、韩文。
顶部选择识别文字，右下角选择界面语言。默认识别简体中文。
繁体中文、日文、韩文和等宽英文为实验模式，依赖对应的系统字体。
使用原尺寸、浅底深字的 PNG。结果仅供核对。只处理你有权查看的图片。
此预览包未签名，运行需要 .NET Framework 4.8，无需联网或安装模型。

Extract all files before launching MosaicReader.exe. Keep freetype.dll beside it.
Open sample.png to check three synthetic lines. Change interface language at bottom right.
Choose the text script at the top. Simplified Chinese is the default.
Traditional Chinese, Japanese, Korean and monospaced English are experimental.
Use original-size PNGs with dark text on a light background. Verify all estimates.
Only use images you are authorized to inspect. This preview is unsigned.
Requires .NET Framework 4.8 and relevant Windows fonts. No network or model required.

春天到了去看海
明天下午一起喝茶
周末去公园散步

Project  https://github.com/Shiaoming123/MosaicReader
Web      https://shiaoming123.github.io/MosaicReader/
"""
with ZipFile(archive, 'w', compression=ZIP_DEFLATED, compresslevel=9) as out:
    for name, path in files.items():
        out.write(path, name)
    out.writestr('START.txt', start.replace('\n', '\r\n').encode('utf-8-sig'))
with ZipFile(archive) as check:
    if check.testzip() is not None or set(check.namelist()) != set(files) | {'START.txt'}:
        raise ValueError('Packaging verification failed')
    for name, path in files.items():
        if check.read(name) != path.read_bytes():
            raise ValueError('Content mismatch in ' + name)

digest = sha256(archive.read_bytes()).hexdigest()
(args.output / 'SHA256SUMS.txt').write_bytes(f'{digest}  {archive.name}\n'.encode('ascii'))
print(archive.name, archive.stat().st_size, digest)
