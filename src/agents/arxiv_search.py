"""Fetch paper abstracts from arXiv."""
import arxiv
from tenacity import retry, stop_after_attempt, wait_exponential

from config import config
from src.agents.common import run_retrieval
from src.state import RetrievedDoc, WorkflowState
from src.utils import clean_text


@retry(stop=stop_after_attempt(3), wait=wait_exponential(min=2, max=10), reraise=True)
def search_arxiv(query: str, max_results: int) -> list[RetrievedDoc]:
    search = arxiv.Search(
        query=query, max_results=max_results, sort_by=arxiv.SortCriterion.Relevance
    )
    return [
        {
            "source": "arxiv",
            "title": clean_text(result.title),
            "url": result.entry_id,
            "content": clean_text(result.summary),
            "published": result.published.strftime("%Y-%m-%d"),
        }
        for result in arxiv.Client().results(search)
    ]


def arxiv_search_node(state: WorkflowState) -> dict:
    return run_retrieval(
        state, name="Arxiv", flag="needs_arxiv", key="arxiv_docs",
        search=search_arxiv, max_results=config.max_arxiv_papers,
    )
