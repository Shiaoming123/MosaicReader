"""Frozen post-development challenge. Never import these sentences into the application."""
import argparse
import csv
import importlib.util
from pathlib import Path
import statistics
import sys

# Synthetic names, ordinary negation, and unusual combinations. Fixed before recognition.
SENTENCES = [
    "不要把蓝色钥匙带走", "林小棠今天没有迟到", "明天也许不去河边",
    "陈知远还没收到信", "玻璃杯里放着纽扣", "木匠正在修纸风筝",
    "她说的是不要开门", "路边的钟停在昨天",
    "这封邮件不是我写的", "许青禾已经改了地址", "顾南舟并不认识他",
    "别把盐罐当成糖盒", "猫在雨伞下面睡觉", "周四之前暂时不付款",
    "唐若宁说先别签字", "白色抽屉装着海风",
    "这张票不能再使用", "宋以安把旧书还了", "没有人答应这件事情",
    "周未然打算周末出门", "请勿删除最后一行", "雨声落在空的信封里",
    "他没有说可以取消", "沈书遥借走了望远镜",
]
SETTINGS = [(16, 3), (17, 4), (18, 5), (19, 6), (20, 7), (21, 7), (22, 8), (24, 8)]
FONTS = ["msyh.ttc", "simsun.ttc", "simhei.ttf"]


def read(path):
    with Path(path).open(encoding="utf-8-sig", newline="") as handle:
        return list(csv.reader(handle, delimiter="\t"))


def generate():
    with Path("challenge-source.tsv").open("w", encoding="utf-8", newline="") as out:
        writer = csv.writer(out, delimiter="\t", lineterminator="\n")
        for i, text in enumerate(SENTENCES):
            size, block = SETTINGS[i % 8]
            writer.writerow([f"source{i}.png", text, FONTS[i // 8], size, block])


def check_bounds():
    from PIL import Image
    for filename, *_ in read("challenge.tsv"):
        with Image.open(filename) as image:
            gray = image.convert("L")
        bounds = gray.point(lambda value: 255 if value < 242 else 0).getbbox()
        if bounds is None or bounds[0] < 1 or bounds[1] < 1 or bounds[2] >= gray.width or bounds[3] >= gray.height:
            raise ValueError(f"Fixture may have clipped text: {filename}")
    print("All 24 fixture ink bounds are inside the image")


def summarize(results):
    spec = importlib.util.spec_from_file_location("score", Path(__file__).with_name("score.py"))
    score = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(score)
    actual = {row[0]: row for row in read(results)}
    expected = read("challenge.tsv")
    if set(actual) != {row[0] for row in expected}:
        raise ValueError("Result names do not match the challenge")
    for name, cases in [("all", expected)] + [(font, [row for row in expected if row[2] == font]) for font in FONTS]:
        edits = sum(score.distance(row[1], actual[row[0]][1]) for row in cases)
        chars = sum(len(row[1]) for row in cases)
        exact = sum(row[1] == actual[row[0]][1] for row in cases)
        reject = sum(not actual[row[0]][1] for row in cases)
        elapsed = [int(actual[row[0]][2]) for row in cases]
        print(f"{name}: exact={exact}/{len(cases)}, edits={edits}/{chars}, "
              f"CER={edits/chars:.2%}, rejected={reject}, median_ms={statistics.median(elapsed)}, "
              f"total_ms={sum(elapsed)}")
    for row in expected:
        output = actual[row[0]][1]
        if output != row[1]:
            print(f"FAIL {row[0]} expected={row[1]!r} actual={output!r}")


def coverage(path):
    rows = read(path)
    chars = sum(len(text) for _, text, *_ in read("challenge.tsv"))
    usable = [row for row in rows if row[2] == "1"]
    if len(rows) != chars:
        raise ValueError("Missing candidate rows")
    for count in [1, 3, 5, 10]:
        hit = sum(row[1] in row[3][:count] for row in usable)
        print(f"top{count}: {hit}/{chars} overall={hit/chars:.2%}, "
              f"{hit}/{len(usable)} on matching-length single-line outputs")
    print(f"matching_length_positions={len(usable)}/{chars}")


CANDIDATE_SOURCE = r"""
using System;using System.IO;using System.Drawing;using System.Reflection;using System.Linq;using System.Collections.Generic;
class CandidateDump {
 [STAThread]static void Main(string[] args){
  var t=Assembly.LoadFrom(args[0]).GetType("Engine");var engine=Activator.CreateInstance(t);
  var run=t.GetMethod("Run");Console.OutputEncoding=new System.Text.UTF8Encoding(false);
  foreach(string entry in File.ReadAllLines(args[1])){
   var row=entry.Split('\t');var expected=row[1];var chars=new List<string>();int lines=0;
   using(var bitmap=new Bitmap(row[0]))foreach(var line in (System.Collections.IEnumerable)run.Invoke(engine,new object[]{bitmap,7})){
    var type=line.GetType();if((bool)type.GetField("coarse").GetValue(line))continue;
    lines++;chars.AddRange((IEnumerable<string>)type.GetField("options").GetValue(line));
   }
   bool usable=lines==1&&chars.Count==expected.Length;
   for(int i=0;i<expected.Length;i++)
    Console.WriteLine(row[0]+"\t"+expected[i]+"\t"+(usable?"1":"0")+"\t"+(usable?chars[i]:""));
  }
 }
}
"""


def main():
    sys.stdout.reconfigure(encoding="utf-8")
    parser = argparse.ArgumentParser()
    parser.add_argument("action", choices=["generate", "check-bounds", "summarize", "coverage", "candidate-source"])
    parser.add_argument("path", nargs="?")
    args = parser.parse_args()
    if args.action == "generate":
        generate()
    elif args.action == "check-bounds":
        check_bounds()
    elif args.action == "summarize":
        summarize(args.path)
    elif args.action == "coverage":
        coverage(args.path)
    else:
        Path("CandidateDump.cs").write_text(CANDIDATE_SOURCE, encoding="utf-8")


if __name__ == "__main__":
    main()
