"""Fetch article summaries from Wikipedia."""
import wikipedia
from tenacity import retry, stop_after_attempt, wait_exponential

from config import config
from src.agents.common import run_retrieval
from src.state import RetrievedDoc, WorkflowState
from src.utils import clean_text, get_logger

logger = get_logger()


@retry(stop=stop_after_attempt(2), wait=wait_exponential(min=2, max=5), reraise=True)
def search_wiki(query: str, max_results: int) -> list[RetrievedDoc]:
    docs: list[RetrievedDoc] = []
    for title in wikipedia.search(query, results=max_results):
        try:
            page = wikipedia.page(title, auto_suggest=False)
            summary = page.summary
        except wikipedia.exceptions.WikipediaException as exc:
            logger.info("Skipping Wikipedia page %r: %s", title, type(exc).__name__)
            continue
        docs.append(
            {"source": "wikipedia", "title": page.title, "url": page.url,
             "content": clean_text(summary)}
        )
    return docs


def wiki_search_node(state: WorkflowState) -> dict:
    return run_retrieval(
        state, name="Wikipedia", flag="needs_wiki", key="wiki_docs",
        search=search_wiki, max_results=config.max_wiki_results,
    )
