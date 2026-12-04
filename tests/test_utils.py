from config import Config
from src.utils import clean_text, safe_json_parse, truncate_for_prompt


def test_json_plain():
    assert safe_json_parse('{"a": 1}') == {"a": 1}


def test_json_fenced_with_chatter():
    assert safe_json_parse('Sure:\n```json\n{"a": {"b": 2}}\n```\ndone {x}') == {"a": {"b": 2}}


def test_json_invalid():
    assert safe_json_parse("no json here {a: 1}") == {}


def test_clean_text():
    assert clean_text("  a \n\n b  ", 3) == "a b"


def test_truncate_respects_budget():
    docs = [{"title": "t", "content": "x" * 500, "source": "web"}] * 10
    out = truncate_for_prompt(docs, 1200)
    assert len(out) <= 1200
    assert out.startswith("[1]") and "[3]" not in out


def test_config_flags_missing_key():
    assert Config(groq_api_key="", gemini_api_key="").validate()
    assert Config(groq_api_key="", gemini_api_key="k", max_iterations=2).validate() == []
