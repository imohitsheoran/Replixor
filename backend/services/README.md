# Backend domain services

These TypeScript modules are deterministic domain logic, separated from cloud
provisioning so they can be unit-tested without cloud-provider credentials.

- `agent-orchestrator.ts`: produces the fixed MVP plan of two Tester tasks,
  two Analyzer tasks and one Evidence Verifier task. The verifier is blocked
  until all four upstream tasks succeed.
- `claim-evidence-policy.ts`: checks evidence references, SHA-256 format,
  integrity state and provenance presence before a claim enters independent
  review. It never emits a VERIFIED or REFUTED verdict.

These modules create plans and gates only. They do not execute binaries, invoke
AI models, persist tasks, or claim that work has run. Those require the deployed
queue/worker and evidence storage services.
