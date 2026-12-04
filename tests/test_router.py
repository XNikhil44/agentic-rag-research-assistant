from langchain_core.language_models.fake_chat_models import FakeListChatModel

from src.agents import router


def test_parses_reply():
    route = router.parse_route(
        '{"query_type": "factual", "needs_arxiv": false, "needs_web": "false", "needs_wiki": true}'
    )
    assert route == {"query_type": "factual", "search_query": "", "needs_arxiv": False,
                     "needs_web": False, "needs_wiki": True}


def test_bad_reply_uses_defaults():
    route = router.parse_route("not json")
    assert route["query_type"] == "research"
    assert route["needs_arxiv"] and route["needs_web"] and not route["needs_wiki"]


def test_node_uses_model_reply(monkeypatch):
    reply = '{"query_type": "howto", "needs_web": true}'
    monkeypatch.setattr(router, "get_fast_llm", lambda: FakeListChatModel(responses=[reply]))
    out = router.router_node({"query": "q"})
    assert out["query_type"] == "howto" and out["needs_web"] and out["iteration"] == 0


def test_node_survives_llm_failure(monkeypatch):
    def broken():
        raise RuntimeError("no key")

    monkeypatch.setattr(router, "get_fast_llm", broken)
    out = router.router_node({"query": "q"})
    assert out["needs_web"] and "LLM failed" in out["trace"][0]
