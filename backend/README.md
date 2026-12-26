# REPLIXOR backend — AWS Amplify Gen 2

This directory contains the Amplify Gen 2 infrastructure foundation and
cloud-independent domain services for the Linux x86-64 ELF crash-investigation
MVP.

## Infrastructure definitions in the repository

- **Auth:** email-based authentication through Amplify Auth.
- **Data:** Company, Membership, Project, Investigation, EvidenceRecord, Claim,
  AgentTask and AuditEvent models.
- **Storage:** private per-identity S3 paths for initial uploads.
- **Data authorization:** owner-protected model records; user-pool is the
  default API authorization mode.

## Domain services implemented

- `services/agent-orchestrator.ts` creates the five-task MVP plan: two Tester
  tasks, two Analyzer tasks and one Evidence Verifier task. The verifier is
  blocked until all four upstream tasks succeed.
- `services/claim-evidence-policy.ts` checks evidence references, SHA-256
  syntax, integrity state and provenance presence before a claim enters
  independent review.
- `tests/domain-services.test.ts` covers task planning, verifier gating,
  missing evidence, valid evidence linkage and invalid evidence metadata.

These are deterministic planning and policy modules. They do not invoke AI
models, run tests, persist task state, execute binaries, or produce final
VERIFIED/REFUTED verdicts.

## Security boundary

This is not yet a completed production backend. Owner protection does not
provide company-wide collaboration. Current private storage paths are per
identity, not per company.

Do not change records or objects to public/authenticated-wide access to make
team sharing work. Before enabling shared company data, implement server-side
membership resolution and role checks for every company-scoped operation.
Never trust a company ID, role, or storage path merely because the browser sent
it. Add tests proving that users from one company cannot access another
company's records or artifacts.

Untrusted binaries must not execute inside API request handlers or ordinary
serverless functions. Execution requires a separately isolated worker runtime.

## Local setup

Prerequisites: Node.js 22+, npm, an AWS account, and AWS credentials or an
authorized deployment role with permission to provision the required services.

From this directory:

```sh
npm install
npm run typecheck
npm run test:domain
npx ampx sandbox
```

Provisioning creates cloud resources and may incur charges. Confirm account,
region, IAM permissions and expected cost first.

## Deterministic domain rules

The dependency-free rules in `domain/investigation.mjs` define the MVP's five
agent task slots, legal investigation lifecycle transitions and evidence gates
for claim verdicts. Run them locally with:

```sh
npm run test:domain
```

These are unit-tested policy functions, not deployed API authorization. A
production handler must derive verifier approval from trusted persisted state,
not accept a browser-provided boolean.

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
- Investigation lifecycle APIs, durable queue and worker orchestration.
- Real Tester/Analyzer execution and independent verifier implementation.
- Isolated Linux x86-64 ELF execution workers and crash reproduction.
- Verdict adjudication, report generation, deployment and operational tests.

Never store passwords, AWS credentials, access tokens or secret keys in this
repository or browser code.
