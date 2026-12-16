"""Score a complete requested split of tests/multiscript.cjs, including abstentions."""
import argparse
import json
import statistics
from pathlib import Path
from score import distance


def summarize(rows):
    hits = errors = rejected = edits = chars = aligned = 0
    pixel = {1: 0, 5: 0, 10: 0}
    elapsed = []
    for row in rows:
        text, value = row["text"], row["value"]
        hits += text == value
        errors += bool(value) and text != value
        rejected += not value
        chars += len(text)
        edits += distance(text, value)
        elapsed.append(row["ms"])
        if len(row["lines"]) != 1 or len(text) != len(value):
            continue
        aligned += len(text)
        options = row["lines"][0]["options"]
        if len(options) != len(text):
            raise ValueError("Candidate count does not match output")
        for k in pixel:
            pixel[k] += sum(c in choices[:k] for c, choices in zip(text, options))
    return (f"{hits}/{len(rows)} exact, {errors} wrong, {rejected} rejected, "
            f"CER {edits}/{chars} ({edits/chars:.2%}), "
            f"options@1/5/10 {pixel[1]}/{pixel[5]}/{pixel[10]} of {chars} ({aligned} aligned), "
            f"median {statistics.median(elapsed):g} ms")


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("results", type=Path)
    parser.add_argument("split", choices=["dev", "test", "all"])
    parser.add_argument("--detail", action="store_true")
    corpus = parser.add_mutually_exclusive_group()
    corpus.add_argument("--alphabet", action="store_true", help="Read alphabet.tsv instead of multiscript.tsv")
    corpus.add_argument("--layout", action="store_true", help="Read layout.tsv instead of multiscript.tsv")
    parser.add_argument("--modes", default="all")
    parser.add_argument("--strict", action="store_true", help="Fail if any sentence differs")
    args = parser.parse_args()
    manifest = "layout.tsv" if args.layout else "alphabet.tsv" if args.alphabet else "multiscript.tsv"
    source = Path(__file__).with_name(manifest).read_text(encoding="utf-8")
    expected = {}
    for i, line in enumerate(source.splitlines()[1:], 1):
        part, lang, font, size, k, x, y, text = line.split("\t")
        if args.split != "all" and part != args.split:
            continue
        if args.modes != "all" and lang not in args.modes.split(","):
            continue
        expected[i] = (part, lang, font, int(size), int(k), int(x), int(y), text)
    cases = [json.loads(line) for line in args.results.read_text(encoding="utf-8").splitlines()]
    if not expected or len(cases) != len(expected) or {row["id"] for row in cases} != expected.keys():
        raise ValueError("Missing, duplicated or unexpected records")
    renderers = {row.get("renderer", "Canvas") for row in cases}
    if len(renderers) != 1 or not renderers.issubset({"Canvas", "DOM", "TextRenderer"}):
        raise ValueError("Score each source renderer separately")
    print(manifest, args.split, next(iter(renderers)))
    for row in cases:
        if tuple(row[key] for key in ("part", "lang", "font", "size", "k", "x", "y", "text")) != expected[row["id"]]:
            raise ValueError("Results and fixture manifest disagree")
        if args.detail and row["text"] != row["value"]:
            print(row["id"], row["lang"], repr(row["text"]), "=>", repr(row["value"]), row["ms"])
    for mode in dict.fromkeys(row["lang"] for row in cases):
        print(mode, summarize([row for row in cases if row["lang"] == mode]))
    print("Total", summarize(cases))
    if args.strict and any(row["text"] != row["value"] for row in cases):
        raise SystemExit(1)


if __name__ == "__main__":
    main()
