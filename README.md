# REPLIXOR

REPLIXOR is an evidence-first software investigation platform. The current repository contains the browser frontend prototype and the initial architecture/contracts scaffold.

## Frontend

The static application is in `frontend/` and uses only HTML, CSS and plain JavaScript. The visual system uses forest green, soft sage and hot pink on a light canvas.

The current UI includes:
- Workspace overview and investigation navigation.
- Single-file investigation intake and local preview metadata.
- Focused investigation views for data flow, entity relationships, execution workflow, failure/crash mapping, claims and evidence.
- Evidence library, team/roles and reports views.

**Important:** this is currently a frontend prototype. File selection reads local file metadata only; it does not upload, execute, parse or analyze the selected binary. Drafts are held in browser memory and are not persisted. Diagrams and verdicts must come from real engine output and are not fabricated.

## GitHub Pages deployment

A GitHub Actions workflow at `.github/workflows/pages.yml` validates the static frontend, packages `frontend/` and deploys it to GitHub Pages whenever frontend files are pushed to `main`. It can also be started manually from the Actions tab.

One-time repository setting:
1. Open **Settings → Pages**.
2. Under **Build and deployment**, set **Source** to **GitHub Actions**.
3. Open **Actions** and monitor **Deploy REPLIXOR frontend to GitHub Pages**.

After a successful run, GitHub Pages publishes the site at:

`https://imohitsheoran.github.io/Replixor/`

If the repository Pages source is not set to **GitHub Actions**, the deployment job may be blocked until that setting is changed.

## Engineering direction

- **Frontend:** HTML, CSS and plain JavaScript.
- **Core investigation logic:** C.
- **Shared contracts:** small, versioned JSON schemas and binary formats.
- **Evidence:** every observation and claim must preserve provenance. A crash observation must not be presented as a confirmed root cause without sufficient evidence.
- **Execution safety:** untrusted binaries must not execute inside ordinary serverless request handlers. A separately isolated execution boundary is required before live binary execution is enabled.

## Repository layout

- `frontend/` — browser application.
- `backend/` — future API, identity and data-access foundation.
- `engines/` — C-based investigation engines.
- `shared/` — schemas and protocol definitions.
- `docs/` — architecture and engineering decisions.
- `tests/` — native and contract tests.

## Current implementation boundary

GitHub Pages hosts the static frontend only. It does not provide company authentication, tenant isolation, persistent investigations, binary analysis, evidence storage, AI agents, or secure execution workers. Those require backend services and validated security boundaries.
