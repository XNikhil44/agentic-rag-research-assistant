# Agentic RAG Multi-Agent Research Assistant

A research assistant that takes a question, pulls evidence from arXiv, the web and
Wikipedia, writes a cited answer, and critiques its own draft before finishing.

> Status: work in progress.

## Planned architecture

```
Query -> Router -> [arXiv | Web | Wikipedia] -> Synthesis -> Reflection -> Answer
                          ^                                      |
                          +---------- refine if incomplete ------+
```

## Progress

- [x] Day 1: project setup, config, shared state, utilities, LLM factory
- [x] Day 2: retrieval agents (arXiv, web, Wikipedia)
- [x] Day 3: router agent
- [x] Day 4: synthesis agent with citation checks
- [x] Day 5: reflection agent and LangGraph workflow
- [x] Day 6: command line interface
- [x] Day 7: Streamlit UI
- [ ] Day 8: evaluation and results

## Setup

Requires Python 3.10+.

```bash
python -m venv .venv
source .venv/bin/activate      # Windows: .venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env           # then add a Groq and/or Gemini key
python -m pytest
```

## Usage

```bash
python main.py "What is retrieval augmented generation?"
python main.py "your question" --trace    # show what each agent did
python main.py "your question" --json     # machine-readable output
python main.py --interactive              # type exit to quit
```

## Web UI

```bash
streamlit run app.py
```
