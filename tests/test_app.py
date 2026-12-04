from streamlit.testing.v1 import AppTest

from config import config
from src import graph

STATE = {
    "final_answer": "Answer [1]",
    "citations": [{"number": 1, "source": "web", "title": "T",
                   "url": "https://example.com", "snippet": "s"}],
    "all_docs": [{"source": "web", "title": "T", "url": "https://example.com"}],
    "iteration": 1,
    "is_complete": True,
    "trace": ["Router: ok"],
}


class FakeGraph:
    def stream(self, inputs, stream_mode):
        yield STATE


def test_question_shows_answer(monkeypatch):
    monkeypatch.setattr(config, "groq_api_key", "k")
    monkeypatch.setattr(graph, "research_graph", FakeGraph())
    app = AppTest.from_file("../app.py", default_timeout=30).run()
    app.text_input(key="query").input("q")
    next(b for b in app.button if b.label == "Research").click().run()
    assert not app.exception
    assert any(m.value == "Answer [1]" for m in app.markdown)
    assert [m.value for m in app.metric] == ["1", "1", "1"]


def test_sample_button_fills_question(monkeypatch):
    monkeypatch.setattr(config, "groq_api_key", "k")
    app = AppTest.from_file("../app.py", default_timeout=30).run()
    app.sidebar.button[0].click().run()
    assert app.text_input(key="query").value.startswith("What is retrieval")
