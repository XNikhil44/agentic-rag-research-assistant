"""Run the full research workflow once.

Usage: python -m examples.try_pipeline "your question"
"""
import sys

from src.graph import research_graph


def main() -> None:
    # Windows consoles may not use UTF-8 by default.
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    query = " ".join(sys.argv[1:]) or "What is retrieval augmented generation?"
    state = research_graph.invoke({"query": query})

    print(state["final_answer"])
    print("\nSources:")
    for c in state["citations"]:
        print(f"[{c['number']}] ({c['source']}) {c['title']}\n    {c['url']}")
    print("\nTrace:", *state["trace"], sep="\n  ")


if __name__ == "__main__":
    main()
