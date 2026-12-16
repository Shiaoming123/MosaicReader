"""Score exact matches and character edits, including rejected text as deletions."""
import argparse
import statistics
from pathlib import Path


def distance(left, right):
    costs = list(range(len(right) + 1))
    for i, a in enumerate(left, 1):
        row = [i]
        for j, b in enumerate(right, 1):
            row.append(min(row[-1] + 1, costs[j] + 1, costs[j - 1] + (a != b)))
        costs = row
    return costs[-1]


def rows(path):
    return [line.split("\t") for line in Path(path).read_text(encoding="utf-8-sig").splitlines()]


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("results")
    parser.add_argument("manifests", nargs="*", default=["hold.tsv", "independent.tsv"])
    parser.add_argument("--report-only", action="store_true")
    args = parser.parse_args()
    actual = {}
    for result in rows(args.results):
        if len(result) < 3 or result[0] in actual:
            raise ValueError("Malformed or duplicated result row")
        actual[result[0]] = result
    expected = [r for path in args.manifests for r in rows(path)]
    names = [r[0] for r in expected]
    if len(names) != len(set(names)) or set(actual) != set(names):
        raise ValueError("Fixture/result names differ or a fixture is duplicated")
    failures = 0
    for manifest in args.manifests:
        exact = reject = errors = total = false_accept = 0
        times = []
        cases = rows(manifest)
        for key, text, *_ in cases:
            _, result, ms, *_ = actual[key]
            exact += text == result
            reject += not result
            false_accept += not text and bool(result)
            errors += distance(text, result)
            total += len(text)
            times.append(int(ms))
            if result != text:
                failures += 1
                print(f"FAIL {key}: expected={text!r}, actual={result!r}")
        cer = f"{errors / total * 100:.2f}%" if total else "n/a (negative fixtures)"
        print(f"{Path(manifest).stem}: exact={exact}/{len(cases)}, rejected={reject}, "
              f"edits={errors}, characters={total}, CER={cer}, false_accept={false_accept}, "
              f"median_ms={statistics.median(times)}")
    return 1 if failures and not args.report_only else 0


if __name__ == "__main__":
    raise SystemExit(main())
