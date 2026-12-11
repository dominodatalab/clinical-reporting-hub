# Architecture

The Clinical Reporting Hub is a monorepo with two packages:

| Package | Stack | Role |
|---------|-------|------|
| `clinical-reporting-service/` | Python, FastAPI, httpx, Pydantic v2, ReportLab | Backend API + server that talks to the Domino APIs and serves the built frontend |
| `clinical-reporting-ui/` | Vite, React 18, TypeScript, Ant Design 5, Zustand, TanStack Query | Single-page frontend, built to `dist/` and served by the backend |

## Request flow

```
Browser
  │
  ▼
clinical-reporting-service  (FastAPI, port 8888)
  ├─ serves the built UI (clinical-reporting-ui/dist) as static assets
  └─ exposes its own API under /api/v1/*
         routes ─► services ─► clients ─► core HTTP ─► Domino APIs
                                                       /api/governance/v1, /v4,
                                                       /api/jobs, /api/users,
                                                       /api/projects, /api/datasetrw,
                                                       /remotefs, /api/apps
```

## Backend

Requests flow through four layers, each with one responsibility:

- **`app/api/routes/`** — FastAPI routers mounted under `/api/v1/*`, one module per resource (`governance`, `jobs`, `datasets`, `volumes`, `projects`, `users`, `system`). Each endpoint declares a `response_model` and delegates to a service. Cross-cutting concerns live in `middleware.py` (captures the caller's `Authorization` header and public host into request context) and `error_handler.py` (a decorator that maps `FileNotFoundError` -> 404, `ValueError` -> 400, and anything else -> 500).
- **`app/services/`** — Business logic. Services call the typed downstream clients, do the manipulation/aggregation (merging bundles with policies and evidence, computing staleness, read-back verification, rendering the PDF), and return the Hub's own domain models.
- **`app/clients/`** — One typed client per downstream Domino API. Methods return Pydantic models. The upstream request/response shapes live in **`app/clients/schemas/`**, modeled from the OpenAPI specs in `app/clients/specs/`, with `extra="allow"` so unknown upstream fields pass through untouched.
- **`app/schemas/`** — the Hub's own request/response domain models: what the API accepts and returns, kept separate from the upstream shapes so a change in a Domino payload doesn't leak into the contract.
- **`app/core/`** — `domino_client.py` (async httpx client; forwards the caller's auth, issues host-relative requests against `DOMINO_USER_HOST`) and `context/auth.py` (request-scoped auth context set by the middleware).


### Backend layout

- `app/main.py` — FastAPI app factory: middleware, routers, SPA static serving
- `app/api/routes/` — API endpoints (`/api/v1/*`)
- `app/api/middleware.py` — captures the forwarded `Authorization` header + public host
- `app/api/error_handler.py` — shared error-handling decorator for routes
- `app/services/` — business logic (one module per resource, e.g. `bundle_service.py`)
- `app/clients/` — downstream Domino API clients; `app/clients/schemas/` upstream models; `app/clients/specs/` the OpenAPI specs they are modeled from
- `app/schemas/` — the API's domain request/response models (`governance.py`, `projects.py`, `users.py`, `jobs.py`, `snapshots.py`, `system.py`, `report.py`, `common.py`)
- `app/core/` — async Domino HTTP client, auth context, and the null-safe schema base
- `tests/` — pytest suite

### API surface

All endpoints are under `/api/v1/`.

| Group | Prefix |
|-------|--------|
| Governance | `/api/v1/governance` |
| Jobs | `/api/v1/jobs` |
| Datasets | `/api/v1/datasets` |
| Volumes | `/api/v1/volumes` |
| Projects | `/api/v1/projects` |
| Users | `/api/v1/users` |
| System | `/api/v1` |

## Frontend

A Vite + React 18 + TypeScript single-page app styled with Ant Design 5, using Zustand for UI/scope state, TanStack Query for server state, and Highcharts for charts. The production build is emitted to `dist/` and served by the backend.

The frontend mirrors the backend's type split: `src/api/types/` holds types that match the backend's `/api/v1` responses exactly, `src/api/clients/` holds the fetch functions, and `src/types/domino.ts` is the UI domain model — the shapes components consume, including client-side enrichment like `_attachments` / `_staleness`. Server state loads through TanStack Query hooks (`src/hooks/`); scope/filter/column state lives in a Zustand store (`src/store/`).

### Data flow

Components read the UI domain model from `src/types/domino.ts`. The API layer (`src/api/clients/`) returns the exact backend response types from `src/api/types/`; the query hooks in `src/hooks/` fetch those responses and enrich them into the domain model that components consume.

### Frontend layout

- `index.html` — Vite entry; loads `src/index.tsx`
- `src/index.tsx` — mounts `<App/>`, imports antd reset + global styles
- `src/App.tsx` — root: layout, data loading, scope filters, renders the page + drawer
- `src/pages/` — page components (e.g. `QCTrackerPage.tsx`)
- `src/components/` — one component per file (DetailDrawer, BulkActionBar, EvidenceField, ScriptedCheckRow, StagePipeline, StagePopoverContent, StatusFlags, FindingsDrawer, CSVUploadDrawer, ColumnVisibilityDropdown, ResizableHeaderCell, EmptyState, …)
- `src/api/` — API layer: `client.ts` (fetch wrapper `api.get/post/patch`), `clients/` (one module per backend resource), `types/` (response types mirroring `/api/v1` exactly)
- `src/types/domino.ts` — the UI domain model, independent of `api/types`
- `src/hooks/` — TanStack Query hooks (`useDashboard`, `useBundleDetail`, `useProjects`, `useSystem`)
- `src/store/` — Zustand stores (`scopeStore.ts`)
- `src/utils/` — pure helpers (format, bundle, dataExplorer, staleness, status, markdown, agent, job)
- `src/theme.ts` — the Domino Design System theme (`ref` palette, `color` semantic tokens, `font`) and the Ant Design theme built from it
- `src/constants.ts` — terminology defaults and the monospace font stack
- `src/lib/` — third-party setup (dayjs + Highcharts), side-effect imports
- `src/styles/` — global styles

## Running locally

The repo-root launcher builds the frontend and runs the backend that serves it:

```bash
./app.sh            # combined: build UI, then serve everything from the backend on :8888
./app.sh --backend  # backend only (API) on :8888
./app.sh --dev      # Vite dev server (UI) on :3000 + backend API on :8000, HMR; UI proxies /api
./app.sh --prod     # serve an already-built UI (no rebuild); errors if dist/ is missing
```

`--dev` is the only mode that runs two servers (open `http://localhost:3000`); the combined and `--prod` modes serve the built UI and the API from one backend. Combined and `--prod` run without auto-reload.

By hand:

```bash
# Backend
cd clinical-reporting-service
uv sync
uv run uvicorn app.main:app --host 0.0.0.0 --port 8888

# Frontend (separate terminal, for development)
cd clinical-reporting-ui
npm install
npm run dev
```

The backend serves the UI from `clinical-reporting-ui/dist` (build it with `npm run build`, or let `app.sh` do it). `STATIC_DIR` can point at a different build directory. The backend talks to Domino using `DOMINO_USER_HOST` and the forwarded caller auth token, so the Domino-backed features return `503` until those are present (running inside a Domino App, or with them set locally).

Inside a Domino App (`--prod`, the manifest `entryPoint`) the launcher serves entirely from what the compute-environment image baked. The Dockerfile sets `STATIC_DIR_IMAGE` (the built `dist`), `SERVICE_DIR_IMAGE` (the backend code), and `UV_PROJECT_ENVIRONMENT` (the baked `.venv`); `app.sh --prod` serves that `dist`, runs the backend from `SERVICE_DIR_IMAGE`, and the runtime `uv sync` is a no-op against the baked venv. All three are unset locally, where `app.sh` builds/syncs in the working tree as usual.

## Tests

Both packages have self-contained, hermetic test suites — no backend, network, or Domino host required.

```bash
# Backend (pytest): schema mapping, service logic (stubbed clients), route/integration tests
cd clinical-reporting-service
uv sync                                    # installs runtime + dev deps from uv.lock
uv run pytest                              # everything (testpaths = tests/unit)
uv run pytest tests/unit/test_routes.py    # routes only
uv run ruff check app tests && uv run mypy # lint + type-check

# Frontend unit tests (Vitest): utils + store logic under jsdom
cd clinical-reporting-ui
npm install                        # also pulls in vitest + jsdom (required before `npm run build`)
npm run test:unit                  # single run
npm run test:unit:watch            # watch mode

# Frontend end-to-end tests (Playwright): every /api/v1 call mocked via page.route
npx playwright install --with-deps chromium   # first time only
npm run test:e2e                   # headless
npm run test:e2e:ui                # interactive
```

Backend tests mock the module-level downstream client singletons, so services and routes are exercised without a Domino host. Frontend unit test files live beside the code they exercise in `__tests__/` folders; e2e specs live in `e2e/` with the mock API in `e2e/mock-api.ts`.
