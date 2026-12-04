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

        def json(self):
            return {"query": {"pages": pages}}

    def fake_get(url, params, headers, timeout):
        assert headers["User-Agent"]
        return FakeResponse()

    monkeypatch.setattr(wiki_search.requests, "get", fake_get)
    docs = wiki_search.search_wiki("q", 3)
    assert [d["title"] for d in docs] == ["A", "B"]
    assert docs[0]["content"] == "first text"
