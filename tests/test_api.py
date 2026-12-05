import json

from fastapi.testclient import TestClient

import api


class FakeGraph:
    def stream(self, inputs, stream_mode):
        yield "updates", {"router": {"trace": ["Router: ok"]}}
        yield "updates", {"reflection": {"is_complete": False, "refined_query": "x",
                                         "iteration": 1, "trace": []}}
        yield "values", {"final_answer": "A", "iteration": 1}


def test_streams_progress_then_result(monkeypatch):
    monkeypatch.setattr(api.config, "groq_api_key", "k")
    monkeypatch.setattr(api, "research_graph", FakeGraph())
    response = TestClient(api.app).post("/api/research", json={"query": "q"})
    lines = [json.loads(line) for line in response.text.splitlines()]
    assert [e["type"] for e in lines] == ["node", "node", "result"]
    assert lines[1]["again"] is True and lines[2]["final_answer"] == "A"


def test_rejects_blank_question(monkeypatch):
    monkeypatch.setattr(api.config, "groq_api_key", "k")
    assert TestClient(api.app).post("/api/research", json={"query": "  "}).status_code == 422
