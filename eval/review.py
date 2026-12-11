"""Blind human review of answer quality.

    python -m eval.review make    # writes review_sheet.md, review_scores.csv, review_key.json
    python -m eval.review score   # reads the filled-in scores and unblinds them

The three configurations answered the same questions. `make` shuffles their answers
under the labels A, B and C, so you rate each answer without knowing which
configuration wrote it. Fill in review_scores.csv, then run `score`.
Do not open review_key.json before you finish rating.
"""
import csv
import json
import random
import sys
from pathlib import Path

from eval.evaluate import HERE

MODES = ("agentic", "agentic_no_ranking", "baseline")
LABELS = ("A", "B", "C")
SEED = 7
SHEET, SCORES, KEY = (HERE / n for n in ("review_sheet.md", "review_scores.csv", "review_key.json"))

RUBRIC = """Rate every answer from 1 to 5:

- 5: correct, complete, clear, and each [n] citation supports the sentence it is attached to
- 3: mostly correct but thin, vague, or with a few weak or unchecked citations
- 1: wrong, off topic, or citations that do not support the claims

Check at least one or two citations per answer by opening the source. Rate the
answer only, not how long it is.
"""


def load_answers() -> dict[str, dict[str, str]]:
    """Answers by question id and mode, for questions answered by every mode."""
    folder = HERE
    per_mode = {}
    for mode in MODES:
        report = json.loads((folder / f"results_{mode}.json").read_text(encoding="utf-8"))
        per_mode[mode] = {r["id"]: r["answer"] for r in report["results"]
                          if r.get("ok") and r.get("answer")}
    shared = set.intersection(*(set(a) for a in per_mode.values()))
    return {q: {m: per_mode[m][q] for m in MODES} for q in sorted(shared, key=_order)}


def _order(question_id: str) -> int:
    return int(question_id.lstrip("q"))


def blind(answers: dict[str, dict[str, str]], seed: int = SEED) -> dict[str, dict[str, str]]:
    """For each question, which mode sits behind each label."""
    rng = random.Random(seed)
    key = {}
    for question in answers:
        modes = list(MODES)
        rng.shuffle(modes)
        key[question] = dict(zip(LABELS, modes))
    return key


def summarise(scores: dict[str, dict[str, float]], key: dict[str, dict[str, str]]) -> dict:
    """Mean rating and wins per mode, over questions rated for all three answers."""
    rated = [q for q in key if q in scores and all(l in scores[q] for l in LABELS)]
    totals = {m: [] for m in MODES}
    wins = {m: 0.0 for m in MODES}
    for q in rated:
        by_mode = {key[q][l]: scores[q][l] for l in LABELS}
        best = max(by_mode.values())
        winners = [m for m, v in by_mode.items() if v == best]
        for m, v in by_mode.items():
            totals[m].append(v)
        for m in winners:
            wins[m] += 1 / len(winners)
    return {
        "questions_rated": len(rated),
        "mean_rating": {m: round(sum(v) / len(v), 2) if v else None for m, v in totals.items()},
        "wins": {m: round(w, 1) for m, w in wins.items()},
    }


def make() -> int:
    answers = load_answers()
    if not answers:
        print("No question has an answer from every configuration yet.")
        return 1
    key = blind(answers)
    items = json.loads((HERE / "sample_queries.json").read_text(encoding="utf-8"))
    questions = {i["id"]: i["query"] for i in items}
    parts = [f"# Blind answer review\n\n{RUBRIC}\nWrite your ratings in review_scores.csv.\n"]
    for question, by_mode in answers.items():
        asked = questions[question]
        parts.append(f"\n---\n\n## {question}: {asked}\n")
        for label in LABELS:
            parts.append(f"\n### Answer {label}\n\n{by_mode[key[question][label]].strip()}\n")
    SHEET.write_text("".join(parts), encoding="utf-8")
    KEY.write_text(json.dumps(key, indent=2), encoding="utf-8")
    with SCORES.open("w", newline="", encoding="utf-8") as f:
        writer = csv.writer(f)
        writer.writerow(["id", *LABELS])
        writer.writerows([[q, "", "", ""] for q in answers])
    print(f"Wrote {SHEET.name} ({len(answers)} questions). Rate in {SCORES.name}.")
    return 0


def read_scores(path: Path) -> dict[str, dict[str, float]]:
    scores = {}
    with path.open(newline="", encoding="utf-8") as f:
        for row in csv.DictReader(f):
            given = {}
            for label in LABELS:
                value = (row.get(label) or "").strip()
                if value:
                    number = float(value)
                    if not 1 <= number <= 5:
                        raise ValueError(f"{row['id']} {label}: rating must be 1 to 5")
                    given[label] = number
            scores[row["id"]] = given
    return scores


def score() -> int:
    key = json.loads(KEY.read_text(encoding="utf-8"))
    result = summarise(read_scores(SCORES), key)
    print(json.dumps(result, indent=2))
    if result["questions_rated"] < len(key):
        print(f"Only {result['questions_rated']} of {len(key)} questions are fully rated.")
    return 0


def main(argv: list[str] | None = None) -> int:
    command = (argv if argv is not None else sys.argv[1:])[:1]
    if command == ["make"]:
        return make()
    if command == ["score"]:
        return score()
    print(__doc__)
    return 1


if __name__ == "__main__":
    sys.exit(main())
