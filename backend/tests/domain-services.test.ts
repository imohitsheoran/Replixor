import test from "node:test";
import assert from "node:assert/strict";
import { createInvestigationTaskPlan, canStartEvidenceVerifier } from "../services/agent-orchestrator.js";
import { evaluateClaimEvidence } from "../services/claim-evidence-policy.js";

test("creates exactly two testers, two analyzers and one verifier", () => {
  const plan = createInvestigationTaskPlan("INV-001");
  assert.equal(plan.length, 5);
  assert.equal(plan.filter((t) => t.agentRole === "TESTER").length, 2);
  assert.equal(plan.filter((t) => t.agentRole === "ANALYZER").length, 2);
  assert.equal(plan.filter((t) => t.agentRole === "EVIDENCE_VERIFIER").length, 1);
  assert.equal(plan[4].status, "BLOCKED");
  assert.equal(plan[4].dependsOn.length, 4);
});

test("rejects invalid investigation identifiers", () => {
  assert.throws(() => createInvestigationTaskPlan("../other-tenant"));
});

test("verifier cannot start until all four upstream tasks succeed", () => {
  const plan = createInvestigationTaskPlan("INV-002");
  assert.equal(canStartEvidenceVerifier(plan.map((t) => ({ ...t, status: "SUCCEEDED" }))), true);
  assert.equal(canStartEvidenceVerifier(plan), false);
});

test("claim without evidence remains inconclusive", () => {
  const result = evaluateClaimEvidence({
    claimId: "CL-1", statement: "The program crashed", claimType: "OBSERVATION", evidenceIds: [],
  }, []);
  assert.equal(result.status, "INCONCLUSIVE");
  assert.equal(result.eligibleForIndependentReview, false);
});

test("claim with valid linked evidence can enter review but is not verified", () => {
  const result = evaluateClaimEvidence({
    claimId: "CL-2", statement: "The process terminated with SIGSEGV", claimType: "OBSERVATION", evidenceIds: ["EV-1"],
  }, [{
    evidenceId: "EV-1", sha256: "a".repeat(64), integrityStatus: "VALID", provenancePresent: true,
  }]);
  assert.equal(result.status, "READY_FOR_REVIEW");
  assert.equal(result.eligibleForIndependentReview, true);
  assert.match(result.reasons[1], /not a VERIFIED verdict/);
});

test("rejects invalid digest, unvalidated integrity and missing provenance", () => {
  const result = evaluateClaimEvidence({
    claimId: "CL-3", statement: "Root cause identified", claimType: "ROOT_CAUSE", evidenceIds: ["EV-2"],
  }, [{
    evidenceId: "EV-2", sha256: "not-a-hash", integrityStatus: "UNVERIFIED", provenancePresent: false,
  }]);
  assert.equal(result.status, "INCONCLUSIVE");
  assert.equal(result.eligibleForIndependentReview, false);
  assert.equal(result.reasons.length, 3);
});
