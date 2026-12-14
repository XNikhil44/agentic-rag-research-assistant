# Reproducing the evaluation

Everything below runs from the repository root. The free API tiers rate-limit
heavily, so the full evaluation can take several days of waiting.

## 1. Setup

```powershell
python -m venv .venv
.\.venv\Scripts\python -m pip install -r requirements.txt
copy .env.example .env      # then add GROQ_API_KEY and/or GEMINI_API_KEY
.\.venv\Scripts\python -m pytest -q
```

The tests use fakes, so they need no keys and no network.

## 2. Run the three configurations

Run one at a time, and repeat each command until it ends with
`Clean results: 20 of 20 questions`. A run stops by itself after two failed
questions in a row; running the same command again continues where it stopped.

```powershell
.\.venv\Scripts\python -m eval.evaluate --delay 60                 # agentic + ranking
.\.venv\Scripts\python -m eval.evaluate --no-ranking --delay 60    # agentic, no ranking
.\.venv\Scripts\python -m eval.evaluate --baseline --delay 60      # single web search
```

A result counts as clean when no language-model call failed. Saved results are
discarded automatically if the code under `src/`, `eval/evaluate.py`, the model
names, the retrieval limits or the questions change, so do not edit these between
runs. Use `--fresh` to start a configuration again.

## 3. Compare

```powershell
.\.venv\Scripts\python -m eval.compare
```

This averages the metrics over the questions that all three runs completed cleanly.

## 4. Rate answer quality

```powershell
.\.venv\Scripts\python -m eval.review make     # writes eval/review_sheet.md
```

Rate each answer from 1 to 5 in `eval/review_scores.csv`, without opening
`eval/review_key.json`. Then:

```powershell
.\.venv\Scripts\python -m eval.review score
```

The shuffle uses a fixed seed, so the key can be regenerated. The ratings committed
here were made by a language model; replace them with your own to check them.

## What is not reproducible

Web search results, arXiv listings and the language models change over time, and
each question ran once, so numbers from a new run will differ somewhat from the
ones in the README.
