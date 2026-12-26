# REPLIXOR

REPLIXOR is an evidence-first software investigation platform. The MVP focuses
on Linux x86-64 ELF crash triage, reproducibility and independent evidence
verification.

## Frontend

The browser application is in `frontend/` and uses HTML, CSS and plain
JavaScript. Its visual system uses forest green, soft sage and hot pink.

The current interface includes:
- Sign-in and company registration screens.
- Company workspace and project navigation.
- Single-target investigation intake with optional crash input and environment manifest.
- Five-role investigation task board (two Testers, two Analyzers, one Evidence Verifier).
- DFD, ER diagram, execution workflow, crash/memory and claims/evidence views.
- Team and reports views.

The interface calls the self-hosted API for authentication. It does not yet
upload binaries, execute them, or display generated analysis findings. Those
must come from real backend and engine output.

## Authentication architecture

AWS Amplify has been removed. The backend is a portable Node.js API backed by
PostgreSQL:
- Argon2id password hashing.
- PostgreSQL-backed server sessions and HttpOnly cookies.
- CSRF protection, login/register rate limiting, Helmet and exact-origin CORS.
- Atomic first-company, first-user and ADMIN-membership creation.

See [backend/README.md](backend/README.md) for setup and deployment details.
Never store passwords, session IDs or secrets in browser localStorage.

## Local development

1. Start PostgreSQL and create a database/user.
2. Apply `backend/db/migrations/001_identity.sql`.
3. Copy `backend/.env.example` to `backend/.env` and configure the database,
   session secret and frontend origin.
4. From `backend/`, run `npm install` and `npm start`.
5. Serve `frontend/` from the exact origin configured in `FRONTEND_ORIGIN`.
6. Set `window.REPLIXOR_API_BASE` in `frontend/js/config.js` to the API URL.

## Engineering direction

- Frontend: HTML, CSS and plain JavaScript.
- Core investigation logic: C.
- Backend/API: portable Node.js and PostgreSQL.
- Shared contracts: versioned JSON schemas and binary formats.
- Evidence: every observation and claim must preserve provenance.
- Execution safety: untrusted binaries require a separately isolated worker.

## Repository layout

- `frontend/` — browser application and authentication UI.
- `backend/` — Node.js API, PostgreSQL migrations and domain policies.
- `engines/` — C-based investigation engines.
- `shared/` — schemas and protocol definitions.
- `docs/` — architecture and engineering decisions.
- `tests/` — native and contract tests.

## Current implementation boundary

Authentication API code and database schema are committed but have not yet been
deployed or tested against a production database. GitHub Pages serves static
frontend files only; it cannot host the Node.js API or PostgreSQL database.
Company-wide RBAC, invitations, password recovery, persistent investigation
APIs, artifact storage, AI execution and isolated binary workers remain future
implementation work.
