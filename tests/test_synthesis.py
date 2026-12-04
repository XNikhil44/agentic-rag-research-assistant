from langchain_core.language_models.fake_chat_models import FakeListChatModel

from src.agents import synthesis

DOC = {"source": "web", "title": "T", "url": "u", "content": "c"}


def test_invalid_citations_are_removed():
    assert synthesis.clean_citations("a [1, 2] b [7] c 【2】", 2) == "a [1][2] b  c [2]"


def test_line_reference_citations_are_understood():
    assert synthesis.clean_citations("a 【1†L3-L5】 b [2†source]", 2) == "a [1] b [2]"


def test_merge_drops_duplicate_urls():
    assert synthesis.merge_docs({"arxiv_docs": [DOC], "web_docs": [DOC]}) == [DOC]


def test_every_document_fits_in_context():
    docs = [{**DOC, "url": str(i), "content": "x" * 3000} for i in range(12)]
    context = synthesis.build_context(docs)
    assert "[12]" in context and len(context) <= synthesis.CONTEXT_BUDGET


def test_node_builds_citations(monkeypatch):
    monkeypatch.setattr(synthesis, "get_llm",
                        lambda: FakeListChatModel(responses=["Fact [1] [9]"]))
    out = synthesis.synthesis_node({"query": "q", "web_docs": [DOC]})
    assert [c["number"] for c in out["citations"]] == [1]
    assert "[9]" not in out["draft_answer"]


def test_no_documents_skips_llm(monkeypatch):
    monkeypatch.setattr(synthesis, "get_llm", lambda: 1 / 0)
    out = synthesis.synthesis_node({"query": "q"})
    assert out["citations"] == [] and "No documents" in out["draft_answer"]
