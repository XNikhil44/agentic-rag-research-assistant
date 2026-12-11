import csv
import json

from eval import review


def test_blinding_hides_every_mode_behind_one_label_per_question():
    answers = {"q1": {}, "q2": {}, "q3": {}}
    key = review.blind(answers)
    for labels in key.values():
        assert sorted(labels) == list(review.LABELS)
        assert sorted(labels.values()) == sorted(review.MODES)
    assert key == review.blind(answers)  # same seed, same order


def test_summarise_unblinds_and_splits_ties():
    key = {"q1": {"A": "agentic", "B": "agentic_no_ranking", "C": "baseline"},
           "q2": {"A": "baseline", "B": "agentic", "C": "agentic_no_ranking"}}
    scores = {"q1": {"A": 5, "B": 3, "C": 3}, "q2": {"A": 4, "B": 4, "C": 2}}
    result = review.summarise(scores, key)
    assert result["questions_rated"] == 2
    assert result["mean_rating"]["agentic"] == 4.5
    assert result["wins"] == {"agentic": 1.5, "agentic_no_ranking": 0.0, "baseline": 0.5}


def test_unrated_questions_are_left_out():
    key = {"q1": {"A": "agentic", "B": "baseline", "C": "agentic_no_ranking"}}
    assert review.summarise({"q1": {"A": 5}}, key)["questions_rated"] == 0


def test_make_and_score_round_trip(tmp_path, monkeypatch):
    queries = [{"id": f"q{i}", "query": f"question {i}"} for i in (1, 2)]
    (tmp_path / "sample_queries.json").write_text(json.dumps(queries))
    for mode in review.MODES:
        rows = [{"id": f"q{i}", "ok": True,
                 "answer": f"text {review.MODES.index(mode)} for {i}"} for i in (1, 2)]
        (tmp_path / f"results_{mode}.json").write_text(json.dumps({"results": rows}))
    monkeypatch.setattr(review, "HERE", tmp_path)
    monkeypatch.setattr(review, "SHEET", tmp_path / "sheet.md")
    monkeypatch.setattr(review, "SCORES", tmp_path / "scores.csv")
    monkeypatch.setattr(review, "KEY", tmp_path / "key.json")

    assert review.make() == 0
    sheet = (tmp_path / "sheet.md").read_text()
    assert "Answer A" in sheet and "question 1" in sheet
    assert not any(mode in sheet for mode in review.MODES)  # configuration names stay hidden

    with (tmp_path / "scores.csv").open("w", newline="") as f:
        writer = csv.writer(f)
        writer.writerow(["id", "A", "B", "C"])
        writer.writerows([["q1", 5, 3, 1], ["q2", 4, 4, 4]])
    assert review.score() == 0
