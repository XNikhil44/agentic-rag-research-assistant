import json

import pytest

import main

STATE = {
    "query": "q",
    "final_answer": "Answer [1]",
    "citations": [{"number": 1, "source": "web", "title": "T", "url": "u", "snippet": "s"}],
    "is_complete": True,
    "trace": ["Router: ok"],
}


@pytest.fixture
def fake_run(monkeypatch):
    asked = []
    monkeypatch.setattr(main.config, "groq_api_key", "k")
    monkeypatch.setattr(main, "run_query", lambda q, c="": asked.append(q) or STATE)
    return asked


def test_report_and_trace(fake_run, capsys):
    assert main.main(["q", "--trace"]) == 0
    out = capsys.readouterr().out
    assert "Answer [1]" in out and "[1] (web) T" in out and "Router: ok" in out


def test_json_output(fake_run, capsys):
    main.main(["q", "--json"])
    assert json.loads(capsys.readouterr().out)["final_answer"] == "Answer [1]"


def test_interactive_stops_on_exit(fake_run, monkeypatch):
    inputs = iter(["", "first", "exit"])
    monkeypatch.setattr("builtins.input", lambda _: next(inputs))
    main.main(["--interactive"])
    assert fake_run == ["first"]


def test_missing_key(monkeypatch, capsys):
    monkeypatch.setattr(main.config, "groq_api_key", "")
    monkeypatch.setattr(main.config, "gemini_api_key", "")
    assert main.main(["q"]) == 1
    assert "GROQ_API_KEY" in capsys.readouterr().err
