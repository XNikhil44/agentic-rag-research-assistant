"""SwapTest adapter: tests only the synthesis (answer writing) step."""
from src.agents.synthesis import synthesis_node


def ask(question: str, context: str) -> str:
    docs = [
        {"source": "web", "title": f"Document {i}", "url": f"test://{i}", "content": part.strip()}
        for i, part in enumerate(context.split("||"), start=1)
    ]
    result = synthesis_node({"query": question, "all_docs": docs})
    note = result["trace"][-1]
    if "LLM failed" in note:
        raise RuntimeError(note)
    return result["draft_answer"]
