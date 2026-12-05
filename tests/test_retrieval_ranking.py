from src import retrieval
from src.agents import ranker


def doc(url, content):
    return {"source": "web", "title": url, "url": url, "content": content}


def test_chunks_overlap_and_cover_everything():
    chunks = retrieval.chunk_text(" ".join(map(str, range(400))))
    assert len(chunks) == 3
    assert chunks[0].split()[-30:] == chunks[1].split()[:30]
    assert chunks[-1].split()[-1] == "399"
    assert retrieval.chunk_text("") == [] and retrieval.chunk_text("a b") == ["a b"]


def test_bm25_prefers_matching_text():
    scores = retrieval.bm25_scores("neural retrieval", ["cooking rice", "neural retrieval models"])
    assert scores[1] > scores[0] == 0


def test_fusion_rewards_agreement():
    assert retrieval.fuse([1, 2, 3], [2, 3, 1])[0] == 2


def test_finds_relevant_passage_deep_inside_a_long_document():
    long_text = "filler " * 1000 + "zebra migration happens yearly " + "filler " * 1000
    docs, note = retrieval.select_passages("zebra migration", [doc("a", long_text),
                                                               doc("b", "unrelated text")])
    assert docs[0]["url"] == "a" and "zebra migration" in docs[0]["content"]
    assert len(docs[0]["content"].split()) < 600
    assert "re-ranking" in note


def test_model_failure_falls_back_to_keywords(monkeypatch):
    def broken(q, texts):
        raise OSError("offline")

    monkeypatch.setattr(retrieval, "embedding_scores", broken)
    monkeypatch.setattr(retrieval, "rerank_scores", broken)
    docs, note = retrieval.select_passages("zebra", [doc("a", "cats"), doc("b", "zebra facts")])
    assert docs[0]["url"] == "b" and "embeddings failed" in note


def test_ranking_can_be_switched_off(monkeypatch):
    monkeypatch.setattr(ranker.config, "use_ranking", False)
    out = ranker.ranker_node({"query": "q", "web_docs": [doc("a", "x")]})
    assert out["all_docs"][0]["content"] == "x" and "off" in out["trace"][0]
