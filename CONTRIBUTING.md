# Contributing

Bug reports and small improvements are welcome.

## Before you open a pull request

```powershell
python -m venv .venv
.\.venv\Scripts\python -m pip install -r requirements.txt
.\.venv\Scripts\python -m pytest -q
```

The tests use fakes, so they need no API keys and no network. The GitHub Actions
workflow runs the same command on every push and pull request.

For the web UI:

```powershell
cd web
npm install
npm run build
```

## Things to know

- **Never commit `.env`.** It holds API keys and is ignored by git.
- **Evaluation results depend on the code.** Saved results in `eval/` are tied to a
  fingerprint of `src/`, `eval/evaluate.py`, the model names, the retrieval limits and
  the questions. If your change touches any of these, the saved results become
  outdated and the three configurations must be run again (see
  [docs/reproduce.md](docs/reproduce.md)). Say so in the pull request.
- **Do not claim an improvement without a measurement.** If a change is meant to
  improve answers, report the evaluation numbers before and after, and say how many
  questions and runs they come from.
- Keep tests free of network and keys, as the existing ones are.

## Reporting a problem

Open an issue with the question you asked, the command or screen you used, and the
full error or trace (`python main.py "<question>" --trace` prints the trace). Remove
API keys from anything you paste.
