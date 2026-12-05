"""Measure the system on the benchmark questions.

    python -m eval.evaluate              # full agentic workflow
    python -m eval.evaluate --baseline   # single web search, no router or reflection
    python -m eval.evaluate --no-ranking # workflow without passage ranking
    python -m eval.evaluate --limit 1    # quick check
    python -m eval.evaluate --fresh      # ignore saved results and start again

Results are saved as JSON after every question. Running the same command again
resumes: questions that already finished cleanly are skipped, as long as the code,
models and questions have not changed.
"""
import argparse
import hashlib
import json
import sys
import time
from pathlib import Path

from config import config
from src.agents import synthesis_node, web_search_node
from src.graph import research_graph

HERE = Path(__file__).parent
ROOT = HERE.parent
MAX_FAILURES_IN_A_ROW = 2


def keyword_coverage(answer: str, keywords: list[str]) -> float:
    lowered = answer.lower()
    return sum(k.lower() in lowered for k in keywords) / len(keywords) if keywords else 0.0


def source_coverage(citations: list[dict], expected: list[str]) -> float:
    found = {c["source"] for c in citations}
    return sum(s in found for s in expected) / len(expected) if expected else 0.0


def run_agentic(query: str) -> dict:
    return research_graph.invoke({"query": query})


def run_baseline(query: str) -> dict:
    """Plain RAG: one web search, one answer."""
    state: dict = {"query": query, "needs_web": True}
    trace: list[str] = []
    for node in (web_search_node, synthesis_node):
        update = node(state)
        trace += update.pop("trace")
        state.update(update)
    return {**state, "final_answer": state["draft_answer"], "iteration": 1, "trace": trace}


def evaluate_one(item: dict, run) -> dict:
    start = time.perf_counter()
    try:
        state = run(item["query"])
    except Exception as exc:  # record the failure and continue with other queries
        return {"id": item["id"], "ok": False, "problems": [type(exc).__name__]}
    seconds = time.perf_counter() - start

    trace = state.get("trace", [])
    citations = state.get("citations", [])
    return {
        "id": item["id"],
        "answer": state.get("final_answer", ""),  # kept for manual checking
        # A run without a real generated answer must not count towards averages.
        "ok": bool(state.get("all_docs"))
        and not any(t.startswith("Synthesis: LLM failed") for t in trace),
        "problems": [t for t in trace if "failed" in t or "not reviewed" in t],
        "keyword_coverage": keyword_coverage(state.get("final_answer", ""),
                                             item["expected_keywords"]),
        "source_coverage": source_coverage(citations, item["expected_sources"]),
        "citations": len(citations),
        "citation_pass": len(citations) >= item["expected_min_citations"],
        "iterations": state.get("iteration", 0),
        "seconds": round(seconds, 2),
    }


def summarise(results: list[dict]) -> dict:
    good = [r for r in results if r["ok"]]
    summary = {
        "queries": len(results),
        "successful": len(good),
        "runs_with_problems": sum(bool(r["problems"]) for r in results),
    }
    for key in ("keyword_coverage", "source_coverage", "citation_pass",
                "iterations", "seconds"):
        summary[f"avg_{key}"] = (
            round(sum(r[key] for r in good) / len(good), 3) if good else None
        )
    return summary


def fingerprint(items: list[dict]) -> str:
    """Identifies the code, settings and questions that produced a result."""
    digest = hashlib.sha256()
    for path in [*sorted((ROOT / "src").rglob("*.py")), Path(__file__)]:
        digest.update(path.read_text(encoding="utf-8").encode())
    settings = [config.groq_model, config.gemini_model, config.max_arxiv_papers,
                config.max_web_results, config.max_wiki_results, config.max_iterations]
    digest.update(json.dumps([settings, items]).encode())
    return digest.hexdigest()[:12]


def is_clean(result: dict) -> bool:
    """A finished run in which no language model call failed."""
    return result["ok"] and not any("LLM failed" in p for p in result["problems"])


def load_previous(path: Path, mark: str) -> dict[str, dict]:
    """Saved results by question id, if they came from the same setup."""
    if not path.exists():
        return {}
    report = json.loads(path.read_text(encoding="utf-8"))
    if report.get("fingerprint") != mark:
        print("Saved results are from a different version; starting again.")
        return {}
    return {r["id"]: r for r in report["results"]}


def save(path: Path, mode: str, mark: str, items: list[dict], done: dict) -> dict:
    results = [done[i["id"]] for i in items if i["id"] in done]
    report = {"mode": mode, "fingerprint": mark, "total_questions": len(items),
              "summary": summarise(results), "results": results}
    path.write_text(json.dumps(report, indent=2), encoding="utf-8")
    return report


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Evaluate the research assistant")
    parser.add_argument("--baseline", action="store_true", help="plain single-pass web RAG")
    parser.add_argument("--no-ranking", action="store_true",
                        help="agentic workflow without passage ranking, for comparison")
    parser.add_argument("--limit", type=int, help="only run the first N queries")
    parser.add_argument("--delay", type=float, default=10,
                        help="seconds between queries, to respect rate limits")
    parser.add_argument("--output", type=Path, help="where to save the JSON results")
    parser.add_argument("--fresh", action="store_true", help="discard saved results")
    args = parser.parse_args(argv)

    problems = config.validate()
    if problems:
        print(*problems, sep="\n", file=sys.stderr)
        return 1

    items = json.loads((HERE / "sample_queries.json").read_text(encoding="utf-8"))
    mode = "baseline" if args.baseline else "agentic"
    if args.no_ranking:
        config.use_ranking = False
        mode += "_no_ranking"
    run = run_baseline if args.baseline else run_agentic

    output = args.output or HERE / f"results_{mode}.json"
    mark = fingerprint(items)
    done = {} if args.fresh else load_previous(output, mark)

    ran = failures = 0
    for item in items[: args.limit]:
        if item["id"] in done and is_clean(done[item["id"]]):
            print(f"{item['id']}: already done, skipping")
            continue
        if ran:
            time.sleep(args.delay)
        result = evaluate_one(item, run)
        ran += 1
        done[item["id"]] = result
        save(output, mode, mark, items, done)
        print(json.dumps({k: v for k, v in result.items() if k != "answer"}), flush=True)

        failures = 0 if is_clean(result) else failures + 1
        if failures >= MAX_FAILURES_IN_A_ROW:
            print("\nStopping: several runs failed in a row, probably a rate limit. "
                  "Run the same command later to continue.")
            break

    report = save(output, mode, mark, items, done)
    clean = sum(is_clean(r) for r in report["results"])
    print("\nSUMMARY", json.dumps(report["summary"], indent=2), sep="\n")
    print(f"Clean results: {clean} of {len(items)} questions. Saved to {output}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
