# REPLIXOR

REPLIXOR is being rebuilt from a clean repository as an evidence-first software investigation platform.

## Initial engineering direction

- **Frontend:** HTML, CSS and plain JavaScript.
- **Cloud platform:** AWS Amplify for hosting and supported serverless backend capabilities.
- **Core investigation logic:** C, designed for predictable memory and CPU usage.
- **Shared contracts:** Small, versioned JSON schemas and binary formats where appropriate.
- **Evidence:** Every observation and claim must preserve provenance. A crash observation must not be presented as a confirmed root cause without sufficient evidence.

## Repository layout

- `frontend/` — browser application.
- `backend/` — Amplify configuration, API-facing functions and data access.
- `engines/` — C-based investigation engines.
- `shared/` — contracts and shared protocol definitions.
- `docs/` — architecture and engineering decisions.
- `tests/` — native C and contract tests.

## Runtime boundary

Amplify serverless functions have finite execution, memory and payload limits. C engines will be designed as small, bounded-work components and integrated only through supported runtimes. Heavy or untrusted binary execution must remain disabled until a properly isolated execution boundary is implemented and validated.

## Current status

This commit establishes the initial directory scaffold only. It does not claim that authentication, APIs, databases, investigation engines or deployment are implemented.
