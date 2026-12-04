"""Shared logic for retrieval nodes."""
from typing import Callable

from src.state import RetrievedDoc, WorkflowState
from src.utils import get_logger

logger = get_logger()


def run_retrieval(
    state: WorkflowState,
    *,
    name: str,
    flag: str,
    key: str,
    search: Callable[[str, int], list[RetrievedDoc]],
    max_results: int,
) -> dict:
    """Run one source. A failing source returns no documents instead of crashing.

    Only this source's key and the trace are returned, so nodes can run in parallel.
    """
    if not state.get(flag, True):
        return {key: [], "trace": [f"{name}: skipped"]}

    query = state.get("refined_query") or state["query"]
    try:
        docs = search(query, max_results)
    except Exception as exc:  # third-party libraries raise many different types
        logger.warning("%s search failed: %s", name, exc)
        return {key: [], "trace": [f"{name}: failed ({type(exc).__name__})"]}

    return {key: docs, "trace": [f"{name}: {len(docs)} docs"]}
