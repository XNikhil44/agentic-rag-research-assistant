"""Fetch general web results through DuckDuckGo."""
from ddgs import DDGS
from tenacity import retry, stop_after_attempt, wait_exponential

from config import config
from src.agents.common import run_retrieval
from src.state import RetrievedDoc, WorkflowState
from src.utils import clean_text, get_logger

logger = get_logger()


# "auto" lets ddgs pick search engines; if that fails, ask specific ones.
BACKENDS = ("auto", "duckduckgo, brave, mojeek")
TIMEOUT_SECONDS = 20


def _text_search(query: str, max_results: int) -> list[dict]:
    last_error: Exception | None = None
    for backend in BACKENDS:
        try:
            return DDGS(timeout=TIMEOUT_SECONDS).text(
                query, max_results=max_results, backend=backend
            )
        except Exception as exc:  # ddgs raises several error types
            logger.info("Web backend %r failed: %s", backend, type(exc).__name__)
            last_error = exc
    raise last_error


@retry(stop=stop_after_attempt(2), wait=wait_exponential(min=2, max=10), reraise=True)
def search_web(query: str, max_results: int) -> list[RetrievedDoc]:
    return [
        {
            "source": "web",
            "title": r.get("title", "Untitled"),
            "url": r.get("href") or r.get("url", ""),
            "content": clean_text(r.get("body", "")),
        }
        for r in _text_search(query, max_results)
    ]


def web_search_node(state: WorkflowState) -> dict:
    return run_retrieval(
        state, name="Web", flag="needs_web", key="web_docs",
        search=search_web, max_results=config.max_web_results,
    )
