# REPLIXOR frontend

Static browser frontend built with semantic HTML, CSS and plain JavaScript.

## Included screens

- Workspace overview dashboard.
- Investigations list and single-file intake.
- Focused investigation workspace with Data Flow, ER Diagram, Workflow, Failure Map, and Claims & Evidence tabs.
- Evidence library empty state.
- Team and role overview.
- Reports empty state.
- Responsive navigation and mobile layout.

## Current interaction boundary

The user can create an in-memory local draft after selecting one file. The browser preview reads the file name, media type and size only. It does not upload, parse, execute or analyse the selected file. Drafts are not persisted after refresh.

Diagram and crash views intentionally show an engine-pending state. They must be populated only from real, provenance-bearing engine output; the frontend must not fabricate DFD, ERD, workflow, crash location, or root-cause findings.

Authentication, company signup, tenant isolation, team invitations, persistence, evidence storage, APIs and C-engine integration require backend implementation.

## Run locally

Serve the repository's `frontend/` directory with any static HTTP server and open `index.html`. No package install or build step is required.

## Design system

- Forest green: `#174A3C`
- Soft sage: `#DCE8DD`
- Hot pink: `#F04491`
- Light canvas: `#F4F7F1`

Do not place secrets or trusted verification logic in browser code.
