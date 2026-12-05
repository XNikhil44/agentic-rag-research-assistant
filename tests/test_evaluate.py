import json

from eval import compare, evaluate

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


def _run(monkeypatch, out, state, *extra):
    calls = []
    monkeypatch.setattr(evaluate.config, "groq_api_key", "k")
    monkeypatch.setattr(evaluate, "run_agentic", lambda q: calls.append(q) or state)
    evaluate.main(["--delay", "0", "--output", str(out), *extra])
    return len(calls), json.loads(out.read_text())


def test_resume_skips_clean_results(monkeypatch, tmp_path):
    out = tmp_path / "r.json"
    assert _run(monkeypatch, out, STATE, "--limit", "2")[0] == 2
    calls, report = _run(monkeypatch, out, STATE, "--limit", "3")
    assert calls == 1 and len(report["results"]) == 3
    assert _run(monkeypatch, out, STATE, "--limit", "3", "--fresh")[0] == 3


def test_stops_after_repeated_failures_and_retries_them(monkeypatch, tmp_path):
    out = tmp_path / "r.json"
    failed = {**STATE, "trace": ["Synthesis: LLM failed (RateLimitError)"]}
    assert _run(monkeypatch, out, failed)[0] == 2
    calls, report = _run(monkeypatch, out, STATE, "--limit", "2")
    assert calls == 2 and report["summary"]["successful"] == 2


def test_results_from_another_version_are_not_reused(monkeypatch, tmp_path):
    out = tmp_path / "r.json"
    _run(monkeypatch, out, STATE, "--limit", "2")
    report = json.loads(out.read_text())
    out.write_text(json.dumps({**report, "fingerprint": "old"}))
    assert _run(monkeypatch, out, STATE, "--limit", "2")[0] == 2


def test_compare_uses_only_questions_clean_everywhere():
    row = {"ok": True, "problems": [], "keyword_coverage": 1, "source_coverage": 1,
           "citation_pass": True, "iterations": 1, "seconds": 2}
    reports = {
        "a": {"results": [{**row, "id": "q1"}, {**row, "id": "q2"}]},
        "b": {"results": [{**row, "id": "q1", "ok": False}, {**row, "id": "q2"}]},
    }
    common, averages = compare.compare(reports)
    assert common == ["q2"] and averages["b"]["seconds"] == 2
