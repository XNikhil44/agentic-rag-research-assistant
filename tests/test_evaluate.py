import json

from eval import evaluate

ITEM = {"id": "q", "query": "q", "expected_sources": ["web", "arxiv"],
        "expected_keywords": ["alpha", "beta"], "expected_min_citations": 1}
STATE = {"final_answer": "Alpha [1]", "citations": [{"source": "web"}],
         "all_docs": [{}], "iteration": 1, "trace": []}


def test_metrics():
    result = evaluate.evaluate_one(ITEM, lambda q: STATE)
    assert result["ok"] and result["citation_pass"]
    assert result["keyword_coverage"] == 0.5 and result["source_coverage"] == 0.5


def test_failed_runs_are_left_out_of_averages():
    good = evaluate.evaluate_one(ITEM, lambda q: STATE)
    bad = evaluate.evaluate_one(ITEM, lambda q: {**STATE, "trace": ["Synthesis: LLM failed (X)"]})
    crashed = evaluate.evaluate_one(ITEM, lambda q: 1 / 0)
    summary = evaluate.summarise([good, bad, crashed])
    assert summary["successful"] == 1 and summary["avg_keyword_coverage"] == 0.5


def test_writes_report(monkeypatch, tmp_path):
    monkeypatch.setattr(evaluate.config, "groq_api_key", "k")
    monkeypatch.setattr(evaluate, "run_agentic", lambda q: STATE)
    out = tmp_path / "r.json"
    assert evaluate.main(["--limit", "2", "--delay", "0", "--output", str(out)]) == 0
    assert json.loads(out.read_text())["summary"]["queries"] == 2
