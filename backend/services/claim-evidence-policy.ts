/**
 * Evidence-linkage gate for claims. This is not an AI judge and does not
 * establish root cause. It only decides whether a claim is sufficiently
 * linked to integrity-checked evidence to enter independent review.
 */
export interface EvidenceReference {
  evidenceId: string;
  sha256: string;
  integrityStatus: "UNVERIFIED" | "VALID" | "INVALID";
  provenancePresent: boolean;
}

export interface ClaimForReview {
  claimId: string;
  statement: string;
  claimType: "OBSERVATION" | "HYPOTHESIS" | "FINDING" | "ROOT_CAUSE";
  evidenceIds: string[];
}

export interface EvidenceGateResult {
  eligibleForIndependentReview: boolean;
  status: "READY_FOR_REVIEW" | "INCONCLUSIVE" | "NOT_TESTABLE";
  reasons: string[];
}

const SHA256 = /^[a-fA-F0-9]{64}$/;

export function evaluateClaimEvidence(
  claim: ClaimForReview,
  evidence: EvidenceReference[],
): EvidenceGateResult {
  const reasons: string[] = [];
  if (!claim.claimId.trim() || !claim.statement.trim()) {
    return { eligibleForIndependentReview: false, status: "NOT_TESTABLE", reasons: ["Claim identity and statement are required."] };
  }
  if (claim.evidenceIds.length === 0) {
    return { eligibleForIndependentReview: false, status: "INCONCLUSIVE", reasons: ["No evidence is linked to this claim."] };
  }
  if (new Set(claim.evidenceIds).size !== claim.evidenceIds.length) {
    reasons.push("Duplicate evidence IDs are not allowed.");
  }

  const byId = new Map(evidence.map((item) => [item.evidenceId, item]));
  for (const id of claim.evidenceIds) {
    const item = byId.get(id);
    if (!item) {
      reasons.push(`Evidence ${id} is missing.`);
      continue;
    }
    if (!SHA256.test(item.sha256)) reasons.push(`Evidence ${id} has no valid SHA-256 digest.`);
    if (item.integrityStatus !== "VALID") reasons.push(`Evidence ${id} integrity is not validated.`);
    if (!item.provenancePresent) reasons.push(`Evidence ${id} has incomplete provenance.`);
  }

  if (reasons.length) {
    return { eligibleForIndependentReview: false, status: "INCONCLUSIVE", reasons };
  }
  return {
    eligibleForIndependentReview: true,
    status: "READY_FOR_REVIEW",
    reasons: ["All linked evidence references exist and pass the basic integrity/provenance gate.", "This result is not a VERIFIED verdict; an independent reviewer must assess whether the evidence supports the claim."],
  };
}
