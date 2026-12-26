# REPLIXOR backend — AWS Amplify Gen 2

This directory contains the initial Amplify Gen 2 backend definition.

## Infrastructure definitions currently in the repository

- **Auth:** email-based authentication through Amplify Auth.
- **Data:** Company, Membership, Project, Investigation, EvidenceRecord, Claim
  and AgentTask models.
- **Storage:** private per-identity S3 paths for initial uploads.
- **Data authorization:** owner-protected model records; user-pool is the
  default API authorization mode.

## Security boundary

This is a foundation, not a completed production backend. Owner protection
does not provide company-wide collaboration. The current private storage paths
are per identity, not per company.

Do not change records or objects to public/authenticated-wide access to make
team sharing work. Before enabling shared company data, implement server-side
membership resolution and role checks for every company-scoped operation.
Never trust a company ID, role, or storage path merely because the browser sent
it. Add tests proving that users from one company cannot access another
company's records or artifacts.

Untrusted binaries must not execute inside API request handlers or ordinary
serverless functions. Execution requires a separately isolated worker runtime.

## Local setup

Prerequisites: Node.js 20+, npm, an AWS account, and AWS credentials or an
authorized deployment role with permission to provision the required services.

From this directory:

```sh
npm install
npx ampx sandbox
```

Provisioning creates cloud resources and may incur charges. Confirm account,
region, IAM permissions and expected cost first.

## Deployment

The current GitHub Pages workflow only publishes the static frontend; it does
not deploy this backend. Connect the repository to an Amplify Gen 2 app and
configure the backend monorepo path as `backend`, or use an authorized CI
role to run `npx ampx pipeline-deploy`.

## Remaining implementation before production

- Atomic company onboarding and first ADMIN membership creation.
- Invitations, membership acceptance and server-enforced RBAC.
- Secure tenant-scoped queries and mutations with cross-tenant denial tests.
- Company-scoped artifact access after membership authorization is enforced.
- Evidence hashing, provenance validation and append-only audit events.
- Investigation lifecycle services and agent orchestration.
- Two Tester, two Analyzer and one Evidence Verifier task execution workflow.
- Isolated binary execution workers, verdict validation and report generation.
- Cloud deployment, integration tests, operational monitoring and recovery.

Never store passwords, AWS credentials, access tokens or secret keys in this
repository or browser code.
