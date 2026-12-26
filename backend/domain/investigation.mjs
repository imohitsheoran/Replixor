/**
 * Deterministic REPLIXOR MVP domain rules.
 * This module does not execute binaries or make AI-generated claims.
 */

export const AGENT_PLAN = Object.freeze([
  { agentRole: "TESTER", agentSlot: 1, taskType: "CRASH_REPRODUCTION" },
  { agentRole: "TESTER", agentSlot: 2, taskType: "INDEPENDENT_REPRODUCTION" },
  { agentRole: "ANALYZER", agentSlot: 1, taskType: "CRASH_CLASSIFICATION" },
  { agentRole: "ANALYZER", agentSlot: 2, taskType: "INDEPENDENT_ANALYSIS" },
  { agentRole: "EVIDENCE_VERIFIER", agentSlot: 1, taskType: "CLAIM_AND_EVIDENCE_REVIEW" },
]);

const transitions = Object.freeze({
  CREATED: ["INGESTING", "CANCELLED"],
  INGESTING: ["ANALYZING", "FAILED", "CANCELLED"],
  ANALYZING: ["REVIEW_REQUIRED", "FAILED", "CANCELLED"],
  REVIEW_REQUIRED: ["COMPLETED", "ANALYZING", "FAILED", "CANCELLED"],
  COMPLETED: [],
  FAILED: [],
  CANCELLED: [],
});

export function createAgentPlan(investigationId, companyId) {
  if (!validId(investigationId) || !validId(companyId)) {
    throw new TypeError("Valid investigationId and companyId are required");
  }
  return AGENT_PLAN.map((task) => ({
    ...task,
    investigationId,
    companyId,
    status: "PENDING",
    resultEvidenceIds: [],
  }));
}

export function canTransitionInvestigation(from, to) {
  return Object.hasOwn(transitions, from) && transitions[from].includes(to);
}

export function assertInvestigationTransition(from, to) {
  if (!canTransitionInvestigation(from, to)) {
    throw new Error(`Invalid investigation transition: ${from} -> ${to}`);
  }
  return { from, to, allowed: true };
}

/**
 * A verdict is accepted only when the independent verifier has reviewed
 * the claim and every referenced evidence record is integrity-valid.
 * VERIFIED/REFUTED without evidence are rejected, never auto-filled.
 */
export function evaluateClaimVerdict({
  verdict,
  evidence = [],
  verifierReviewed = false,
}) {
  const allowed = ["NOT_TESTABLE", "INCONCLUSIVE", "VERIFIED", "REFUTED"];
  if (!allowed.includes(verdict)) {
    return { accepted: false, reason: "UNKNOWN_VERDICT" };
  }
  if (!verifierReviewed) {
    return { accepted: false, reason: "VERIFIER_REVIEW_REQUIRED" };
  }
  if (["VERIFIED", "REFUTED"].includes(verdict) && evidence.length === 0) {
    return { accepted: false, reason: "EVIDENCE_REQUIRED" };
  }
  if (evidence.some((item) => !item?.id || item.integrityStatus !== "VALID")) {
    return { accepted: false, reason: "EVIDENCE_INTEGRITY_NOT_VALID" };
  }
  return { accepted: true, verdict, evidenceIds: evidence.map((item) => item.id) };
}

function validId(value) {
  return typeof value === "string" &&
    value.length > 0 &&
    value.length <= 128 &&
    /^[A-Za-z0-9][A-Za-z0-9._:-]*$/.test(value);
}
