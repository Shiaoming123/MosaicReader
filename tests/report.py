"""Export a static, synthetic result gallery. Only the rendered pixels can be replayed."""
import argparse
import base64
import json
from pathlib import Path

from challenge import SENTENCES, SETTINGS, FONTS, read

parser = argparse.ArgumentParser()
parser.add_argument('manifest', type=Path)
parser.add_argument('desktop', type=Path)
parser.add_argument('browser', type=Path)
parser.add_argument('output', type=Path)
args = parser.parse_args()


def results(path):
    rows = read(path)
    if len(rows) != len(set(row[0] for row in rows)):
        raise ValueError('Duplicate result')
    return {row[0]: row[1] for row in rows}


desktop = results(args.desktop)
browser = results(args.browser)
fixtures = read(args.manifest)
if len(fixtures) != len(SENTENCES):
    raise ValueError('Expected the complete public challenge set')

report = []
for i, row in enumerate(fixtures):
    filename = f'challenge{i}.png'
    font = i // 8
    size, block = SETTINGS[i % 8]
    if row != [filename, SENTENCES[i], FONTS[font], str(size), str(block)]:
        raise ValueError('Unexpected fixture ' + filename)
    raw = (args.manifest.parent / filename).read_bytes()
    if not raw.startswith(b'\x89PNG\r\n\x1a\n'):
        raise ValueError('Expected a synthetic PNG')
    report.append(dict(font=['Microsoft YaHei', 'SimSun', 'SimHei'][font], size=size,
                       block=block, truth=row[1], windows=desktop[filename],
                       browser=browser[filename], png=base64.b64encode(raw).decode('ascii')))

args.output.write_text(json.dumps(report, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
