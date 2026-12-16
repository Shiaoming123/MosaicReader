"""Generate public regression fixtures. Run manifest, then Windows renderer, then images."""
import argparse
import random
from pathlib import Path

from PIL import Image, ImageDraw

CASES = [
    ("屋子里面有很多书", "msyh.ttc", 20, 5),
    ("吃完早饭再出门", "simsun.ttc", 18, 5),
    ("下午记得取快递", "simhei.ttf", 21, 7),
    ("等我收拾好东西", "msyh.ttc", 24, 6),
    ("朋友们正在聊天", "simsun.ttc", 22, 7),
    ("带上相机去郊游", "simhei.ttf", 20, 5),
]


def manifest():
    with Path("novel.tsv").open("w", encoding="utf-8") as out:
        for i, (text, face, size, block) in enumerate(CASES):
            out.write(f"novel{i}.png\t{text}\t{face}\t{size}\t{block}\n")


def images():
    with Path("bubbles.tsv").open("w", encoding="utf-8") as out:
        for i, (text, face, size, block) in enumerate(CASES):
            with Image.open(f"extra{i}.png") as src:
                gray = src.convert("L")
            bbox = gray.point(lambda value: 255 if value < 239 else 0).getbbox()
            if bbox is None:
                raise RuntimeError("The Windows renderer generated an empty fixture")
            crop = gray.crop((bbox[0] - 14, bbox[1] - 14, bbox[2] + 15, bbox[3] + 15))
            bubble = Image.new("RGB", (crop.width + 120, crop.height + 90), "white")
            bubble.paste(crop.convert("RGB"), (60, 40))
            bubble.save(f"bubble{i}.png")
            out.write(f"bubble{i}.png\t{text}\t{face}\t{size}\t{block}\n")

    generator = random.Random(123)
    grid = Image.new("RGB", (300, 90), "white")
    draw = ImageDraw.Draw(grid)
    for y in range(14, 42, 7):
        for x in range(21, 252, 7):
            value = generator.randrange(140, 241)
            draw.rectangle((x, y, x + 6, y + 6), fill=(value,) * 3)
    grid.save("random.png")
    grid.save("lossy.jpg", quality=75)
    Image.new("RGB", (300, 100), "white").save("blank.png")
    draw.rectangle((20, 13, 253, 44), fill=(75,) * 3)
    grid.save("covered.png")
    Path("negative.tsv").write_text(
        "".join(f"{name}\t\n" for name in ["random.png", "lossy.jpg", "blank.png", "covered.png"]),
        encoding="utf-8",
    )


if __name__ == "__main__":
    args = argparse.ArgumentParser()
    args.add_argument("stage", choices=["manifest", "images"])
    stage = args.parse_args().stage
    manifest() if stage == "manifest" else images()
