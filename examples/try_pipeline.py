"""Run router -> retrieval -> synthesis once, without the graph.

Usage: python -m examples.try_pipeline "your question"
"""
import sys

from src.agents import (arxiv_search_node, router_node, synthesis_node,
                        web_search_node, wiki_search_node)


def main() -> None:
    # Windows consoles may not use UTF-8 by default.
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    query = " ".join(sys.argv[1:]) or "What is retrieval augmented generation?"
    state = {"query": query}
    trace = []
    for node in (router_node, arxiv_search_node, web_search_node,
                 wiki_search_node, synthesis_node):
        update = node(state)
        trace += update.pop("trace")
        state.update(update)

    print(state["draft_answer"])
    print("\nSources:")
    for c in state["citations"]:
        print(f"[{c['number']}] ({c['source']}) {c['title']}\n    {c['url']}")
    print("\nTrace:", *trace, sep="\n  ")


if __name__ == "__main__":
    main()
