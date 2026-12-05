"""HTTP API for the web UI. Run with: python -m uvicorn api:app --port 8000"""
import json
from pathlib import Path
from typing import Iterator

from fastapi import FastAPI, HTTPException
from fastapi.responses import StreamingResponse
from fastapi.staticfiles import StaticFiles
from langgraph.graph import END
from pydantic import BaseModel, Field

from config import config
from src.graph import after_reflection, research_graph
from src.utils import get_logger

logger = get_logger()
app = FastAPI(title="Agentic RAG Research Assistant")

RESULT_KEYS = ("final_answer", "citations", "all_docs", "iteration", "is_complete", "critique")


class Question(BaseModel):
    query: str = Field(min_length=1, max_length=500)
    context: str = Field(default="", max_length=100)


def events(question: Question) -> Iterator[str]:
    """One JSON object per line: node progress first, then the result."""
    state: dict = {}
    inputs = {"query": question.query.strip(), "user_context": question.context}
    try:
        for mode, chunk in research_graph.stream(inputs, stream_mode=["updates", "values"]):
            if mode == "values":
                state = chunk
                continue
            for node, update in chunk.items():
                event = {"type": "node", "node": node, "trace": update.get("trace", [])}
                if node == "reflection":
                    event["again"] = after_reflection(update) != END
                yield json.dumps(event) + "\n"
        yield json.dumps({"type": "result", **{k: state.get(k) for k in RESULT_KEYS}}) + "\n"
    except Exception as exc:  # the stream has started, so report errors inside it
        logger.warning("Research failed: %s", type(exc).__name__)
        yield json.dumps({"type": "error", "message": type(exc).__name__}) + "\n"


@app.post("/api/research")
def research(question: Question) -> StreamingResponse:
    problems = config.validate()
    if problems:
        raise HTTPException(status_code=503, detail=" ".join(problems))
    if not question.query.strip():
        raise HTTPException(status_code=422, detail="The question is empty.")
    return StreamingResponse(events(question), media_type="application/x-ndjson")


# Serve the built UI (npm run build) from the same address.
DIST = Path(__file__).parent / "web" / "dist"
if DIST.is_dir():
    app.mount("/", StaticFiles(directory=DIST, html=True), name="ui")
