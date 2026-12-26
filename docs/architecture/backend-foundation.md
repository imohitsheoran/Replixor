# Backend foundation — data and trust boundary

## Scope of this milestone

This document defines the first backend data contract. It does not claim that an AWS backend, authentication provider, database, upload endpoint or execution worker has been provisioned.

## Tenant boundary

Every company-owned record carries a `company_id`. The backend must derive the authenticated company identity from a verified server-side identity/tenant mapping. It must never trust a browser-supplied `company_id` as authorization.

Every read and write must enforce tenant scope on the server. IDs are identifiers, not access credentials. Employees must receive project-scoped roles; the company owner/admin can manage membership. Authorization failures must not reveal whether another tenant's record exists.

## Record types

The versioned JSON Schema at `shared/schemas/investigation-v1.schema.json` defines three initial record types:

- **Investigation:** company/project association, target format, lifecycle status and artifact digest.
- **Evidence:** immutable evidence identity, source component/version, digest, timestamp and metadata.
- **Claim:** statement, claim category, linked evidence IDs and review status.

A claim is not proof by itself. Evidence references must resolve within the same investigation and company. Root-cause claims require explicit review; a crash observation alone must not be promoted to a confirmed root cause. `INCONCLUSIVE` and `NOT_TESTABLE` are first-class statuses.

## Data integrity

- Compute SHA-256 server-side for uploaded artifacts and evidence objects.
- Store evidence objects as immutable/versioned objects where supported.
- Keep metadata and object storage permissions private by default.
- Record the producer component and version for every evidence item.
- Reject malformed IDs, oversized metadata and unsupported state transitions.
- Never put secrets, raw credentials or customer binaries in logs.

## Runtime boundary

The first Amplify deployment is static hosting only. Do not run customer-provided binaries in a web request handler or ordinary serverless function. A later execution service needs an isolated sandbox/VM boundary, no access to tenant secrets or the evidence supervisor, strict CPU/memory/time/output limits, and a separately verified evidence export path.

## Next backend implementation sequence

1. Select the Amplify backend generation and provision an authenticated development environment.
2. Implement company signup and verified email identity.
3. Establish server-derived tenant membership and role checks.
4. Add project/investigation metadata persistence.
5. Add private evidence object storage and server-side digest calculation.
6. Add audit events and cross-tenant negative tests.
7. Only then connect the frontend to authenticated APIs.

Do not add placeholder credentials or make the frontend pretend these services exist.
