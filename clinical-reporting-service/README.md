# clinical-reporting-service

Python backend for the Clinical Reporting Hub. It exposes a typed API under `/api/v1/*`, runs scripted evidence checks, renders the QC status report PDF, and serves the built frontend.

See [../ARCHITECTURE.md](../ARCHITECTURE.md) for the layer design, layout, API surface, and schema conventions.

Dependencies are managed with [uv](https://docs.astral.sh/uv/) (`pyproject.toml` + `uv.lock`).

## Run

```bash
cd clinical-reporting-service
uv sync
uv run uvicorn app.main:app --host 0.0.0.0 --port 8888
```

Or use the repo-root launcher (`./app.sh`), which also builds and serves the UI. Interactive API docs are at `/docs`. The backend talks to Domino via `DOMINO_USER_HOST` + the forwarded caller token, and returns `503` for Domino-backed routes without them.


## Tests

```bash
uv sync                                 # installs runtime + dev deps (pytest, ruff, mypy, …)
uv run pytest                           # everything (hermetic; clients are stubbed)
uv run pytest tests/unit/test_routes.py # routes only
```
