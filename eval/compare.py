"""Compare saved evaluation runs on the questions that all of them completed cleanly.

    python -m eval.compare
"""
import json
from pathlib import Path

from eval.evaluate import HERE, is_clean

MODES = ("agentic", "agentic_no_ranking", "baseline")
METRICS = ("keyword_coverage", "source_coverage", "citation_pass", "iterations", "seconds")


def compare(reports: dict[str, dict]) -> tuple[list[str], dict[str, dict]]:
    clean = {
        mode: {r["id"]: r for r in report["results"] if is_clean(r)}
        for mode, report in reports.items()
    }
    common = sorted(set.intersection(*(set(c) for c in clean.values()))) if clean else []
    averages = {
        mode: {m: round(sum(c[i][m] for i in common) / len(common), 3) for m in METRICS}
        for mode, c in clean.items()
    } if common else {}
    return common, averages


def main(folder: Path = HERE) -> int:
    reports = {}
    for mode in MODES:
        path = folder / f"results_{mode}.json"
        if path.exists():
            reports[mode] = json.loads(path.read_text(encoding="utf-8"))
    marks = {r.get("fingerprint") for r in reports.values()}
    if len(marks) > 1 or None in marks:
        print("Warning: these results come from different versions of the code.")

    common, averages = compare(reports)
    if not common:
        print("No question was completed cleanly by every run yet.")
        return 1
    print(f"Questions compared: {len(common)} ({', '.join(common)})\n")
    print(f"{'metric':<20}" + "".join(f"{mode:>22}" for mode in averages))
    for metric in METRICS:
        print(f"{metric:<20}" + "".join(f"{a[metric]:>22}" for a in averages.values()))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
