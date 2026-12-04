"""Fetch article introductions from the official Wikipedia (MediaWiki) API."""
import requests
from tenacity import retry, stop_after_attempt, wait_exponential

from config import config
from src.agents.common import run_retrieval
from src.state import RetrievedDoc, WorkflowState
from src.utils import clean_text

API_URL = "https://en.wikipedia.org/w/api.php"
# A descriptive client name; library default user agents may be rejected.
USER_AGENT = "ResearchAssistant/0.1 (educational project)"


@retry(stop=stop_after_attempt(2), wait=wait_exponential(min=2, max=5), reraise=True)
def search_wiki(query: str, max_results: int) -> list[RetrievedDoc]:
    params = {
        "action": "query",
        "format": "json",
        "formatversion": 2,
        "generator": "search",
        "gsrsearch": query,
        "gsrlimit": max_results,
        "prop": "extracts|info|pageprops",
        "exintro": 1,
        "explaintext": 1,
        "exlimit": "max",
        "inprop": "url",
        "ppprop": "disambiguation",
    }
    response = requests.get(
        API_URL, params=params, headers={"User-Agent": USER_AGENT}, timeout=20
    )
    response.raise_for_status()
    pages = response.json().get("query", {}).get("pages", [])

    return [
        {
            "source": "wikipedia",
            "title": page["title"],
            "url": page["fullurl"],
            "content": clean_text(page["extract"]),
        }
        for page in sorted(pages, key=lambda p: p.get("index", 0))
        if page.get("extract") and "disambiguation" not in page.get("pageprops", {})
    ]


def wiki_search_node(state: WorkflowState) -> dict:
    return run_retrieval(
        state, name="Wikipedia", flag="needs_wiki", key="wiki_docs",
        search=search_wiki, max_results=config.max_wiki_results,
    )
