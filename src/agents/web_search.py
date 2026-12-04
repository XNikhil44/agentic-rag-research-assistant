"""Fetch general web results through DuckDuckGo."""
from ddgs import DDGS
from tenacity import retry, stop_after_attempt, wait_exponential

from config import config
from src.agents.common import run_retrieval
from src.state import RetrievedDoc, WorkflowState
from src.utils import clean_text


@retry(stop=stop_after_attempt(3), wait=wait_exponential(min=2, max=10), reraise=True)
def search_web(query: str, max_results: int) -> list[RetrievedDoc]:
    return [
        {
            "source": "web",
            "title": r.get("title", "Untitled"),
            "url": r.get("href") or r.get("url", ""),
            "content": clean_text(r.get("body", "")),
        }
        for r in DDGS().text(query, max_results=max_results)
    ]


def web_search_node(state: WorkflowState) -> dict:
    return run_retrieval(
        state, name="Web", flag="needs_web", key="web_docs",
        search=search_web, max_results=config.max_web_results,
    )
