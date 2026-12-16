"""Generate local browser assets. Run with no arguments for the vocabulary alone."""
from collections import defaultdict
from pathlib import Path
import struct
import sys

root = Path(__file__).resolve().parents[1]
assets = root / 'docs' / 'assets'
punct = '，。！？、：；“”（）《》…'
han = bytes(c for i in range(176, 248) for j in range(161, 255)
            for c in (i, j)).decode('gb2312', 'ignore')
common = set(han)
counts = {}
pairs = defaultdict(list)
for x, y, n in struct.iter_unpack('<HHI', (root / 'src' / 'words.bin').read_bytes()):
    if not y:
        counts[chr(x)] = n
    elif n >= 15 and chr(x) in common and chr(y) in common:
        pairs[chr(x)].append((y, n))
alphabet = punct + ''.join(sorted(han, key=lambda c: -counts.get(c, 0)))


def pack(value):
    """Unsigned LEB128. The decoder is in docs/fonts.js."""
    while value >= 128:
        yield (value & 127) | 128
        value >>= 7
    yield value


data = bytearray(struct.pack('<4sH', b'MRV1', len(alphabet)))
for c in alphabet:
    data.extend(struct.pack('<H', ord(c)))
    data.extend(pack(counts.get(c, 0)))
    data.extend(pack(len(pairs[c])))
    previous = 0
    for code, count in sorted(pairs[c]):
        data.extend(pack(code - previous))
        data.extend(pack(count - 15))
        previous = code
(assets / 'vocab.bin').write_bytes(data)

if len(sys.argv) == 1:
    sys.exit()

from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont


def save(font, text, name):
    sub = subset.Subsetter()
    sub.populate(text=text)
    sub.subset(font)
    font.flavor = 'woff2'
    font.save(assets / name)


ascii_chars = ''.join(map(chr, range(32, 127)))
face = TTFont(sys.argv[1], recalcTimestamp=False)
instantiateVariableFont(face, {'wght': 400}, inplace=True)
save(face, alphabet + ascii_chars, 'reader.woff2')
if len(sys.argv) > 2:
    latin = TTFont(sys.argv[2], recalcTimestamp=False)
    save(latin, ascii_chars + '·×–—…‘’“”→←↗−', 'inter.woff2')
