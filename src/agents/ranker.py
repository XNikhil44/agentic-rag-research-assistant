"""Choose the most relevant passages before synthesis."""
from config import config
from src.agents.synthesis import merge_docs
from src.retrieval import select_passages
from src.state import WorkflowState


def ranker_node(state: WorkflowState) -> dict:
    docs = merge_docs(state)
    if not config.use_ranking:
        return {"all_docs": docs, "trace": ["Ranker: off, using all documents"]}
    # On a retry round also look for what the reviewer found missing.
    query = f"{state['query']} {state.get('refined_query', '')}".strip()
    selected, note = select_passages(query, docs)
    return {"all_docs": selected, "trace": [f"Ranker: {note}"]}
