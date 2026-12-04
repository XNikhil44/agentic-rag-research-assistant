from langchain_core.language_models.fake_chat_models import FakeListChatModel

from src.agents import (arxiv_search, reflection, router, synthesis,
                        web_search, wiki_search)
from src.graph import research_graph


def _fake(monkeypatch, verdicts):
    """Replace every network call. Returns the list of searches performed."""
    searches = []

    def source(name):
        def search(query, max_results):
            searches.append((name, query))
            return [{"source": name, "title": name, "url": f"{name}/{query}", "content": "c"}]
        return search

    monkeypatch.setattr(arxiv_search, "search_arxiv", source("arxiv"))
    monkeypatch.setattr(web_search, "search_web", source("web"))
    monkeypatch.setattr(wiki_search, "search_wiki", source("wikipedia"))

    route = ('{"needs_arxiv": true, "needs_web": true, "needs_wiki": false, '
             '"search_query": "keywords"}')
    reviewer = FakeListChatModel(responses=verdicts)
    monkeypatch.setattr(router, "get_fast_llm", lambda: FakeListChatModel(responses=[route]))
    monkeypatch.setattr(synthesis, "get_llm", lambda: FakeListChatModel(responses=["A [1]"]))
    monkeypatch.setattr(reflection, "get_fast_llm", lambda: reviewer)
    return searches


def test_complete_answer_stops_after_one_round(monkeypatch):
    searches = _fake(monkeypatch, ['{"is_complete": true}'])
    out = research_graph.invoke({"query": "question"})
    assert out["iteration"] == 1 and out["final_answer"] == "A [1]"
    assert sorted(searches) == [("arxiv", "keywords"), ("web", "keywords")]


def test_retry_searches_every_source_and_keeps_documents(monkeypatch):
    searches = _fake(monkeypatch, ['{"is_complete": false, "refined_query": "more"}'])
    out = research_graph.invoke({"query": "question"})
    assert out["iteration"] == 2  # default limit
    assert sorted(searches[2:]) == [("arxiv", "more"), ("web", "more")]
    assert len(out["all_docs"]) == 4
    assert out["query"] == "question"  # original is never overwritten
    assert sum(t.startswith("Synthesis") for t in out["trace"]) == 2


def test_unreadable_review_ends_loop(monkeypatch):
    _fake(monkeypatch, ["no idea"])
    out = research_graph.invoke({"query": "question"})
    assert out["iteration"] == 1
    assert "unreadable" in out["trace"][-1]
