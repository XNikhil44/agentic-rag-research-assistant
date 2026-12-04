"""Command line interface for the research assistant.

Examples:
    python main.py "What is retrieval augmented generation?"
    python main.py "Compare LangGraph and CrewAI" --trace
    python main.py --interactive
    python main.py "What are small language models?" --json
"""
import argparse
import json
import sys

from config import config
from src.graph import research_graph

LINE = "=" * 70


def run_query(query: str, user_context: str = "") -> dict:
    return research_graph.invoke({"query": query, "user_context": user_context})


def to_json(state: dict) -> str:
    keys = ("query", "query_type", "final_answer", "citations", "is_complete",
            "critique", "missing_info", "iteration", "trace")
    return json.dumps({k: state.get(k) for k in keys}, indent=2, ensure_ascii=False)


def format_report(state: dict, trace: bool = False) -> str:
    lines = [LINE, "RESEARCH ANSWER", LINE, "", state.get("final_answer", "")]
    citations = state.get("citations", [])
    if citations:
        lines += ["", "-" * 70, "CITATIONS", "-" * 70]
        for c in citations:
            lines += [f"[{c['number']}] ({c['source']}) {c['title']}", f"    {c['url']}"]
    if not state.get("is_complete", True) and state.get("critique"):
        lines += ["", f"Reviewer note: {state['critique']}"]
    if trace:
        lines += ["", "-" * 70, "TRACE", "-" * 70, *state.get("trace", [])]
    return "\n".join(lines)


def answer(query: str, args: argparse.Namespace) -> None:
    state = run_query(query, args.context)
    print(to_json(state) if args.json else format_report(state, args.trace))


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Agentic RAG research assistant")
    parser.add_argument("query", nargs="?", help="research question")
    parser.add_argument("-i", "--interactive", action="store_true", help="ask many questions")
    parser.add_argument("--context", default="", help="audience, e.g. 'beginners'")
    parser.add_argument("--trace", action="store_true", help="show what each agent did")
    parser.add_argument("--json", action="store_true", help="print JSON")
    args = parser.parse_args(argv)

    if not (args.query or args.interactive):
        parser.error("give a question or use --interactive")

    problems = config.validate()
    if problems:
        print(*problems, sep="\n", file=sys.stderr)
        return 1

    # Windows consoles and redirected output may not default to UTF-8.
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")

    if args.query:
        answer(args.query.strip(), args)
    if args.interactive:
        print("Type a question, or 'exit' to quit.")
        while True:
            try:
                query = input("\n> ").strip()
            except (EOFError, KeyboardInterrupt):
                break
            if query.lower() in ("exit", "quit"):
                break
            if query:
                answer(query, args)
    return 0


if __name__ == "__main__":
    sys.exit(main())
