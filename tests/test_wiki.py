from src.agents import wiki_search


def test_orders_pages_and_skips_disambiguation(monkeypatch):
    pages = [
        {"index": 2, "title": "B", "fullurl": "u2", "extract": "second"},
        {"index": 3, "title": "D", "fullurl": "u3", "extract": "x",
         "pageprops": {"disambiguation": ""}},
        {"index": 1, "title": "A", "fullurl": "u1", "extract": " first  text "},
    ]

    class FakeResponse:
        def raise_for_status(self):
            pass

        def __init__(self, found):
            self.found = found

        def json(self):
            return {"query": {"pages": self.found}}

    def fake_get(url, params, headers, timeout):
        assert headers["User-Agent"]
        if "titles" in params:  # full article request; "B" has none
            text = "" if params["titles"] == "B" else " first  text "
            return FakeResponse([{"extract": text}])
        return FakeResponse(pages)

    monkeypatch.setattr(wiki_search.requests, "get", fake_get)
    docs = wiki_search.search_wiki("q", 3)
    assert [d["title"] for d in docs] == ["A", "B"]
    assert docs[0]["content"] == "first text"
    assert docs[1]["content"] == "second"  # falls back to the introduction


def test_topic_query_drops_filler_words():
    assert wiki_search.topic_query("retrieval augmented generation definition") == (
        "retrieval augmented generation"
    )
    assert wiki_search.topic_query("definition") == "definition"


def test_article_named_in_query_comes_first(monkeypatch):
    titles = ["Prompt engineering", "Generative engine optimization",
              "Retrieval-augmented generation"]
    pages = [{"index": i, "title": t, "fullurl": t, "extract": "x"}
             for i, t in enumerate(titles, 1)]
    monkeypatch.setattr(wiki_search, "_get_pages", lambda params: pages)
    monkeypatch.setattr(wiki_search, "full_text", lambda title, fallback: fallback)

    docs = wiki_search.search_wiki("retrieval augmented generation definition", 2)

    assert [d["title"] for d in docs] == [
        "Retrieval-augmented generation", "Prompt engineering"
    ]
