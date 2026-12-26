import test from "node:test";
import assert from "node:assert/strict";
import {
  AGENT_PLAN,
  createAgentPlan,
  canTransitionInvestigation,
  assertInvestigationTransition,
  evaluateClaimVerdict,
} from "./investigation.mjs";

test("creates exactly two testers, two analyzers and one verifier", () => {
  const tasks = createAgentPlan("inv-001", "co-001");
  assert.equal(tasks.length, 5);
  assert.equal(tasks.filter((x) => x.agentRole === "TESTER").length, 2);
  assert.equal(tasks.filter((x) => x.agentRole === "ANALYZER").length, 2);
  assert.equal(tasks.filter((x) => x.agentRole === "EVIDENCE_VERIFIER").length, 1);
  assert.deepEqual(tasks.map((x) => x.agentSlot), [1, 2, 1, 2, 1]);
  assert.ok(tasks.every((x) => x.status === "PENDING"));
  assert.equal(AGENT_PLAN.length, 5);
});

test("rejects malformed tenant and investigation identifiers", () => {
  assert.throws(() => createAgentPlan("../bad", "co-1"), /Valid/);
  assert.throws(() => createAgentPlan("inv-1", ""), /Valid/);
});

test("allows only defined forward lifecycle transitions", () => {
  assert.equal(canTransitionInvestigation("CREATED", "INGESTING"), true);
  assert.equal(canTransitionInvestigation("INGESTING", "ANALYZING"), true);
  assert.equal(canTransitionInvestigation("ANALYZING", "REVIEW_REQUIRED"), true);
  assert.equal(canTransitionInvestigation("COMPLETED", "ANALYZING"), false);
  assert.throws(() => assertInvestigationTransition("COMPLETED", "ANALYZING"));
});

test("does not accept verdict before independent verifier review", () => {
  const result = evaluateClaimVerdict({
    verdict: "VERIFIED",
    evidence: [{ id: "ev-1", integrityStatus: "VALID" }],
    verifierReviewed: false,
  });
  assert.deepEqual(result, { accepted: false, reason: "VERIFIER_REVIEW_REQUIRED" });
});

test("does not accept VERIFIED or REFUTED without evidence", () => {
  for (const verdict of ["VERIFIED", "REFUTED"]) {
    assert.deepEqual(
      evaluateClaimVerdict({ verdict, evidence: [], verifierReviewed: true }),
      { accepted: false, reason: "EVIDENCE_REQUIRED" },
    );
  }
});

test("rejects evidence with missing or invalid integrity", () => {
  assert.deepEqual(
    evaluateClaimVerdict({
      verdict: "VERIFIED",
      evidence: [{ id: "ev-1", integrityStatus: "UNVERIFIED" }],
      verifierReviewed: true,
    }),
    { accepted: false, reason: "EVIDENCE_INTEGRITY_NOT_VALID" },
  );
});

test("accepts reviewed evidence-backed verdicts only", () => {
  assert.deepEqual(
    evaluateClaimVerdict({
      verdict: "VERIFIED",
      evidence: [{ id: "ev-1", integrityStatus: "VALID" }],
      verifierReviewed: true,
    }),
    { accepted: true, verdict: "VERIFIED", evidenceIds: ["ev-1"] },
  );
});

test("accepts INCONCLUSIVE after review without inventing evidence", () => {
  assert.deepEqual(
    evaluateClaimVerdict({
      verdict: "INCONCLUSIVE",
      evidence: [],
      verifierReviewed: true,
    }),
    { accepted: true, verdict: "INCONCLUSIVE", evidenceIds: [] },
  );
});
