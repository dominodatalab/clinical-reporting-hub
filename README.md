# Clinical Reporting Hub

A Domino App for portfolio-level visibility into clinical QC deliverables: tracking stages, assignments, evidence, findings, and approvals across projects, with one-click status reports.

## Deploying on Domino

1. Create a Domino project with the contents of the repository.
2. Create a new App in the Domino project and set the startup script to `app.sh`.
3. Enable **Allow App to act for viewers** so the App can read data and reassign stages as the signed-in user.
4. Enable **deep linking**.
5. Publish the app.

Domino docs: 
 - [Publish an app](https://docs.domino.ai/cloud/platform-capabilities/features/apps/publish-an-app) 
 - [Publish & deploy app versions](https://docs.domino.ai/6.3/platform-capabilities/features/apps/publish-and-deploy-app-versions) 
 - [Share an app](https://docs.domino.ai/6.3/platform-capabilities/features/apps/share-an-app) 

## Getting Started

- As a **study lead**, I can open the tracker to see every QC deliverable across my projects and spot which ones are unassigned, stale, or blocked by findings.
- As a **QC reviewer**, I can filter to the deliverables assigned to me and jump straight into a bundle's evidence to see what's left to submit.
- As a **programmer**, I can reassign a stage owner inline and run a scripted evidence check without leaving the app.
- As a **manager**, I can export a one-click PDF status report of the current portfolio to share in a review meeting.

## For Developers

Architecture, layout, API surface, and testing details live in [ARCHITECTURE.md](./ARCHITECTURE.md).

Run it locally with the repo-root launcher:

```bash
./app.sh --dev   # Vite dev server (UI) on :3000, backend API on :8000, HMR
```

Open the UI at `http://localhost:3000`; the dev server proxies `/api/*` to the backend. (Combined mode — `./app.sh` — instead builds the UI and serves everything from the backend on `:8888`.)

Domino-backed features need `DOMINO_USER_HOST` and a forwarded auth token (present inside a Domino App), and return `503` without them.
