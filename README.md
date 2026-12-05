# Agentic RAG Multi-Agent Research Assistant

Ask a research question and get a cited answer built from arXiv, web search and
Wikipedia. The system chooses its sources, writes an answer with `[N]` citations,
reviews its own draft and searches again if something is missing.

## Architecture

```mermaid
flowchart LR
    Q[Question] --> R[Router]
    R --> A[arXiv]
    R --> W[Web]
    R --> K[Wikipedia]
    A --> S[Synthesis]
    W --> S
    K --> S
    S --> F[Reflection]
    F -- complete or round limit --> E[Answer]
    F -- incomplete --> A
    F -- incomplete --> W
    F -- incomplete --> K
```

| Agent | Job |
|---|---|
| Router | Classifies the question, picks sources, writes a keyword search query |
| Retrieval (x3) | Fetches from each selected source in parallel, with retries |
| Synthesis | Writes an answer using only the retrieved documents |
| Reflection | Checks coverage and citations, requests another search round if needed |

Built with LangGraph. Groq is the primary LLM provider and Gemini is the backup.

## Setup

Requires Python 3.10+.

```bash
python -m venv .venv
source .venv/bin/activate      # Windows: .venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env           # Windows: copy .env.example .env
```

Add a `GROQ_API_KEY` and/or `GEMINI_API_KEY` to `.env`.

## Usage

### Animated web UI (React + TypeScript)

Needs Node.js 18+.

```bash
cd web
npm install
npm run build
cd ..
python -m uvicorn api:app --port 8000     # open http://localhost:8000
```

For UI development, keep the API running and start `npm run dev` inside `web/`.

### Streamlit and command line

```bash
streamlit run app.py                      # web UI
python main.py "your question" --trace    # command line
python main.py --interactive
```

## Tests

```bash
python -m pytest
```

Tests replace the LLM and the searches with fakes, so they need no keys or network.

## Evaluation

```bash
python -m eval.evaluate              # agentic workflow
python -m eval.evaluate --baseline   # single web search, single answer
```

| Metric | Meaning |
|---|---|
| Keyword coverage | Share of expected keywords found in the answer |
| Source coverage | Share of expected source types that were actually cited |
| Citation pass rate | Share of questions with at least the minimum citations |
| Iterations | Search and review rounds used |
| Seconds | Time per question |

These are simple proxies on five questions. They do not measure factual
correctness. The baseline only searches the web, so its source coverage is lower
by design.

## Project structure

```
config.py            settings from .env
main.py              command line interface
app.py               Streamlit UI
api.py               HTTP API that streams agent progress
web/                 React + TypeScript UI
src/graph.py         LangGraph workflow
src/agents/          router, retrieval, synthesis, reflection
src/llm.py           LLM providers and fallback
src/state.py         data shared between agents
eval/                benchmark questions and metrics
tests/               offline tests
examples/            single pipeline run
```

## Limitations

- Citation numbers are checked to exist, but not that the source supports the claim.
- Only abstracts, search snippets and article introductions are read.
- Free search and LLM services can rate limit or time out.
- No conversation memory; each question is independent.
- Tested with English questions only.

## Author

Nikhil Kumar ([XNikhil44](https://github.com/XNikhil44))
