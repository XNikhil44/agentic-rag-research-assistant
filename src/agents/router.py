"""Classify the query and choose which knowledge sources to consult."""
from langchain_core.messages import HumanMessage, SystemMessage
from langchain_core.output_parsers import StrOutputParser

from src.llm import get_fast_llm
from src.state import WorkflowState
from src.utils import clean_text, get_logger, safe_json_parse

logger = get_logger()

QUERY_TYPES = ("factual", "research", "howto", "comparative")

ROUTER_PROMPT = """You are a query router for a multi-agent research assistant.
Classify the user's research query and decide which knowledge sources to consult.

Sources available:
  - arxiv    : academic papers (research, algorithms, methodology)
  - web      : general web search (news, recent events, tutorials, product info)
  - wikipedia: encyclopedia (definitions, history, general background)

Return STRICT JSON ONLY, no markdown, no explanation. Format:
{"query_type": "factual|research|howto|comparative",
 "needs_arxiv": true|false, "needs_web": true|false, "needs_wiki": true|false,
 "search_query": "3-8 keywords for a search engine, with acronyms expanded",
 "reasoning": "one short sentence"}"""


def _as_bool(value) -> bool:
    return value is True or str(value).strip().lower() == "true"


def parse_route(reply: str) -> dict:
    """Turn the model's reply into routing flags, with safe defaults."""
    data = safe_json_parse(reply)
    query_type = data.get("query_type")
    route = {
        "query_type": query_type if query_type in QUERY_TYPES else "research",
        "search_query": clean_text(str(data.get("search_query") or ""), 200),
        "needs_arxiv": _as_bool(data.get("needs_arxiv")),
        "needs_web": _as_bool(data.get("needs_web")),
        "needs_wiki": _as_bool(data.get("needs_wiki")),
    }
    if not (route["needs_arxiv"] or route["needs_web"] or route["needs_wiki"]):
        route["needs_arxiv"] = route["needs_web"] = True
    return route


def router_node(state: WorkflowState) -> dict:
    messages = [SystemMessage(content=ROUTER_PROMPT), HumanMessage(content=state["query"])]
    note = ""
    try:
        reply = (get_fast_llm() | StrOutputParser()).invoke(messages)
    except Exception as exc:  # providers raise many different error types
        logger.warning("Router LLM call failed: %s", type(exc).__name__)
        reply, note = "", f" (LLM failed: {type(exc).__name__}, used defaults)"

    route = parse_route(reply)
    trace = (
        f"Router: type={route['query_type']}, arxiv={route['needs_arxiv']}, "
        f"web={route['needs_web']}, wiki={route['needs_wiki']}, "
        f"search={route['search_query'] or state['query']!r}{note}"
    )
    return {**route, "iteration": 0, "trace": [trace]}
