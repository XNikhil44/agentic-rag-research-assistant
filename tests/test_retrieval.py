from src.agents import web_search
from src.agents.common import run_retrieval


def _run(state, search):
    return run_retrieval(state, name="X", flag="needs_web", key="web_docs",
                         search=search, max_results=2)


def test_skips_when_not_needed():
    out = _run({"query": "q", "needs_web": False}, lambda q, n: 1 / 0)
    assert out == {"web_docs": [], "trace": ["X: skipped"]}


def test_failure_does_not_crash():
    out = _run({"query": "q"}, lambda q, n: 1 / 0)
    assert out["web_docs"] == []
    assert "failed" in out["trace"][0]


def test_prefers_refined_query():
    seen = []
    _run({"query": "original", "refined_query": "better"}, lambda q, n: seen.append(q) or [])
    assert seen == ["better"]


def test_web_results_are_normalised(monkeypatch):
    class FakeDDGS:
        def __init__(self, timeout):
            pass

        def text(self, query, max_results, backend):
            return [{"title": "T", "href": "https://example.com", "body": " a  b "}]

    monkeypatch.setattr(web_search, "DDGS", FakeDDGS)
    assert web_search.search_web("q", 1) == [
        {"source": "web", "title": "T", "url": "https://example.com", "content": "a b"}
    ]


def test_web_tries_backup_backend(monkeypatch):
    used = []

    class FlakyDDGS:
        def __init__(self, timeout):
            pass

        def text(self, query, max_results, backend):
            used.append(backend)
            if backend == "auto":
                raise TimeoutError
            return []

    monkeypatch.setattr(web_search, "DDGS", FlakyDDGS)
    assert web_search.search_web("q", 1) == []
    assert used == list(web_search.BACKENDS)
