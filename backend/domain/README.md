# Investigation domain policies

This folder contains deterministic, dependency-free business rules shared by
backend handlers and automated tests.

- `investigation.mjs` defines the five-task agent plan, legal investigation
  lifecycle transitions and evidence/verifier gates for claim verdicts.
- `investigation.test.mjs` tests those rules using Node's built-in test runner.

These rules are not an AI agent implementation and do not execute binaries.
Production API handlers must call these policies only after authenticating the
caller and resolving company membership on the server. Never accept a browser
supplied `verifierReviewed: true` as proof; production code must derive this
from a persisted verifier task/review record created by an authorized service.
