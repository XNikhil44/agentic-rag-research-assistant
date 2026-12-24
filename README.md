[![tests](https://github.com/XNikhil44/agentic-rag-research-assistant/actions/workflows/tests.yml/badge.svg)](https://github.com/XNikhil44/agentic-rag-research-assistant/actions/workflows/tests.yml)

# Agentic RAG Multi-Agent Research Assistant

Ask a research question and get a cited answer built from arXiv, web search and
Wikipedia. The system chooses its sources, writes an answer with `[N]` citations,
reviews its own draft and searches again if something is missing.

![The web UI: question box and the live agent pipeline](docs/ui.png)

## Architecture

```mermaid
flowchart LR
    Q[Question] --> R[Router]
    R --> A[arXiv]
    R --> W[Web]
    R --> K[Wikipedia]
    A --> P[Ranker]
    W --> P
    K --> P
    P --> S[Synthesis]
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
| Ranker | Chunks the text, scores it with BM25 and embeddings, re-ranks with a cross-encoder |
| Synthesis | Writes an answer using only the retrieved documents |
| Reflection | Checks coverage and citations, requests another search round if needed |

Built with LangGraph. Groq is the primary LLM provider and Gemini is the backup.

## Retrieval pipeline

1. arXiv abstracts, web snippets and full Wikipedia articles are fetched.
2. Text is split into 180-word chunks with 30 words of overlap.
3. Chunks are ranked by BM25 and by embedding similarity (`bge-small-en-v1.5`),
   merged with reciprocal rank fusion.
4. A cross-encoder (`ms-marco-MiniLM-L-6-v2`) re-ranks the best 20.
5. The top 8 chunks (at most 3 per document) go to the answer.

The index is built in memory for each question; there is no persistent vector
database. The two models run locally and are downloaded on first use. Set
`USE_RANKING=false` to switch ranking off.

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

## Context faithfulness test (SwapTest)

[SwapTest](https://github.com/XNikhil44/swaptest) changes one fact in the retrieved
documents and checks that the answer changes with it.

```bash
pip install git+https://github.com/XNikhil44/swaptest
python -m swaptest.cli swaptest_rag.yaml --repeat 3
```

Result on 24 Dec 2026 (Groq): 3 of 3 cases passed, 3 runs each.
This covers only the synthesis step with three small cases, not search or ranking.

## Evaluation

```bash
python -m eval.evaluate              # agentic workflow
python -m eval.evaluate --no-ranking # same workflow without passage ranking
python -m eval.evaluate --baseline   # single web search, single answer
python -m eval.compare               # compare the saved runs
```

The benchmark has 20 questions. Results are saved after each one, and running the
same command again continues where it stopped, which helps with free-tier rate
limits. Add `--delay 30` to slow down, or `--fresh` to start again. Saved results
are discarded automatically if the code, models or questions change.

| Metric | Meaning |
|---|---|
| Keyword coverage | Share of expected keywords found in the answer |
| Source coverage | Share of expected source types that were actually cited |
| Citation pass rate | Share of questions with at least the minimum citations |
| Iterations | Search and review rounds used |
| Seconds | Time per question |

These are simple proxies on a small set of questions. They do not measure factual
correctness. The baseline only searches the web, so its source coverage is lower
by design.

### Results

All three configurations answered the same 20 questions, once each, with no failed
language-model calls. Averages:

| Metric | Agentic + ranking | Agentic, no ranking | Baseline (web only) |
|---|---|---|---|
| Keyword coverage | 0.912 | 0.938 | 0.950 |
| Source coverage | 0.800 | 0.800 | 0.375 |
| Citation pass rate | 0.95 | 0.95 | 1.00 |
| Iterations | 1.45 | 1.40 | 1.00 |
| Seconds per question | 37.2 | 26.6 | 8.9 |

What the numbers show:

- **The agentic workflow draws on more kinds of sources** (source coverage 0.80 against
  0.375). This is mostly by design, since the baseline only searches the web.
- **On keyword coverage and citation pass rate it did not beat the baseline.** The
  differences are small, but they do not favour the workflow, and it takes three to
  four times longer.
- **Passage ranking made no measurable difference** on these metrics and added about
  10 seconds per question. A likely reason, not tested here, is that arXiv and web
  results are only abstracts and snippets, which are already short.

These metrics count keywords, source types and citation numbers. They do not judge
whether an answer is correct or whether a cited source supports a claim, so they
cannot show that one configuration writes better answers than another. With one run
per question and 20 questions, differences of a few hundredths are within noise.
Answer quality needs rating by a reader, which `python -m eval.review make` prepares:
it shuffles the three configurations' answers under the labels A, B and C, you rate
them from 1 to 5 in `eval/review_scores.csv`, and `python -m eval.review score`
unblinds the ratings and reports the mean rating and wins per configuration. See
"Answer quality" below for the ratings made so far.

### Answer quality (rated blind by an LLM)

The three configurations' answers were also rated from 1 to 5 with
`python -m eval.review`. Their order was shuffled under the labels A, B and C, so
the rater did not know which configuration wrote which answer. **The rater was
Claude, a language model, in a single pass, not a human.** The ratings are in
`eval/review_scores.csv`.

| | Agentic + ranking | Agentic, no ranking | Baseline (web only) |
|---|---|---|---|
| Mean rating (1 to 5) | 4.00 | 4.10 | 3.45 |
| Wins (ties split) | 9.5 | 7.5 | 3.0 |

Paired differences over the 20 questions (mean, and its standard error):

- Agentic + ranking minus baseline: +0.55 (0.29). Better on 13 questions, equal on 2,
  worse on 5.
- Agentic, no ranking, minus baseline: +0.65 (0.20). Better on 12, equal on 6, worse on 2.
- Agentic + ranking minus no ranking: -0.10 (0.22). Better on 7, equal on 5, worse on 8.

Reading: the rater preferred the agentic answers to the baseline answers, which fits
the wider source coverage; baseline answers were more often thin or said that
the retrieved documents lacked technical detail. **Ranking made no difference.**

Limits of this rating:

- The rater is a language model, and a single rater. It may favour longer, more
  structured answers, and the answer formats differ enough between configurations that
  the blinding is imperfect.
- The review sheet held only answer text. Citations were **not** checked against
  their sources, so the ratings do not show that the cited claims are supported.
- Differences of a few tenths are within noise at 20 questions. The comparison with the
  baseline is about two standard errors; it should be repeated with human raters
  (`python -m eval.review make` prepares the sheet) before relying on it.

Step-by-step instructions for repeating all of this are in
[docs/reproduce.md](docs/reproduce.md).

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
src/retrieval.py     chunking, BM25, embeddings and re-ranking
src/state.py         data shared between agents
eval/                benchmark questions and metrics
tests/               offline tests
examples/            single pipeline run
```

## Limitations

- Citation numbers are checked to exist, but not that the source supports the claim.
- Only abstracts and search snippets are read for arXiv and the web, so chunking
  matters mainly for Wikipedia articles.
- The evaluation has 20 questions, one run each, simple automatic metrics, and one LLM rater. It does
  not measure answer correctness (see Results above).
- Some failed web searches are retried on another backend and not reported as
  problems, so a run counts as clean when no language-model call failed, not when
  every source answered.
- Free search and LLM services can rate limit or time out.
- No conversation memory; each question is independent.
- Tested with English questions only.

## Future work

Open items, in the order that would matter most for the research question:

1. **Human ratings.** Repeat the blind answer rating with human readers; the ratings
   so far came from a single language model.
2. **Citation support.** Check whether each cited claim is actually supported by its
   source. The current metrics only check that citation numbers exist.
3. **Hinglish and multilingual questions.** The benchmark is English only.
4. **A fairer baseline.** The baseline only searches the web, so source coverage
   favours the agentic workflow by design. A baseline that queries all three sources
   once would isolate the effect of routing, ranking and reflection.
5. **Repeated runs.** Each question was run once, so run-to-run variation is unknown.
6. **Reporting source failures.** A failed web search that falls back to another
   backend is not counted as a problem in the evaluation.

Changing the retrieval code or the evaluation script changes the saved-result
fingerprint, so items 4 to 6 mean rerunning all three configurations.

## Credits

Two UI components in `web/src/components/ui/` come from [21st.dev](https://21st.dev/),
where both are listed under the MIT license:

- [Asteroid Belt Planet](https://21st.dev/@kedhareswer/components/asteroid-belt-planet)
  by Kedhareswer Naidu (background planet, built on three.js)
- [Fluid Type](https://21st.dev/@reacthive/components/fluid-type) by ReactHive
  (title text)

The rest of the project is released under the [MIT License](LICENSE).

## Author

Nikhil Kumar ([XNikhil44](https://github.com/XNikhil44))
