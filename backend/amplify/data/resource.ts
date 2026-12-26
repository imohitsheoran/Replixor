import { a, defineData, type ClientSchema } from "@aws-amplify/backend";

/**
 * Initial data contract.
 *
 * Records are owner-protected in this foundation. Company-wide shared access
 * must be mediated by a trusted membership/tenant authorization layer before
 * enabling collaborative access; do not replace this with client-side checks.
 */
const schema = a.schema({
  Company: a
    .model({
      name: a.string().required(),
      officialEmail: a.email().required(),
      technologyStack: a.string().array(),
      operatingSystems: a.string().array(),
      createdBy: a.string().required(),
      status: a.enum(["ACTIVE", "SUSPENDED"]),
    })
    .authorization((allow) => [allow.owner()]),

  Membership: a
    .model({
      companyId: a.id().required(),
      userId: a.string().required(),
      email: a.email().required(),
      role: a.enum(["ADMIN", "TESTER", "ANALYZER", "EVIDENCE_VERIFIER"]),
      status: a.enum(["INVITED", "ACTIVE", "DISABLED"]),
    })
    .authorization((allow) => [allow.owner()]),

  Project: a
    .model({
      companyId: a.id().required(),
      name: a.string().required(),
      description: a.string(),
      targetOperatingSystems: a.string().array(),
      createdBy: a.string().required(),
      status: a.enum(["ACTIVE", "ARCHIVED"]),
    })
    .authorization((allow) => [allow.owner()]),

  Investigation: a
    .model({
      companyId: a.id().required(),
      projectId: a.id().required(),
      title: a.string().required(),
      targetFileName: a.string().required(),
      targetFileSha256: a.string(),
      targetFormat: a.string(),
      targetArchitecture: a.string(),
      status: a.enum([
        "CREATED",
        "INGESTING",
        "ANALYZING",
        "REVIEW_REQUIRED",
        "COMPLETED",
        "FAILED",
        "CANCELLED",
      ]),
      environmentManifest: a.json(),
      createdBy: a.string().required(),
    })
    .authorization((allow) => [allow.owner()]),

  EvidenceRecord: a
    .model({
      companyId: a.id().required(),
      investigationId: a.id().required(),
      evidenceType: a.enum([
        "BINARY_METADATA",
        "CRASH_ARTIFACT",
        "RUNTIME_FACT",
        "ENVIRONMENT_MANIFEST",
        "TEST_RESULT",
        "LOG",
        "OTHER",
      ]).required(),
      artifactUri: a.string(),
      sha256: a.string().required(),
      source: a.string().required(),
      provenance: a.json().required(),
      observedAt: a.datetime().required(),
      integrityStatus: a.enum(["UNVERIFIED", "VALID", "INVALID"]),
    })
    .authorization((allow) => [allow.owner()]),

  Claim: a
    .model({
      companyId: a.id().required(),
      investigationId: a.id().required(),
      statement: a.string().required(),
      claimType: a.enum([
        "OBSERVATION",
        "HYPOTHESIS",
        "FINDING",
        "ROOT_CAUSE",
        "ENVIRONMENT",
        "REPRODUCIBILITY",
        "OTHER",
      ]),
      evidenceIds: a.string().array(),
      verdict: a.enum([
        "NOT_TESTABLE",
        "INCONCLUSIVE",
        "VERIFIED",
        "REFUTED",
      ]),
      reviewerId: a.string(),
      rationale: a.string(),
    })
    .authorization((allow) => [allow.owner()]),

  AuditEvent: a
    .model({
      companyId: a.id().required(),
      investigationId: a.id(),
      actorId: a.string().required(),
      action: a.string().required(),
      resourceType: a.string().required(),
      resourceId: a.string(),
      outcome: a.enum(["ALLOWED", "DENIED", "FAILED"]).required(),
      details: a.json(),
      occurredAt: a.datetime().required(),
    })
    .authorization((allow) => [allow.owner()]),

  AgentTask: a
    .model({
      companyId: a.id().required(),
      investigationId: a.id().required(),
      agentRole: a.enum(["TESTER", "ANALYZER", "EVIDENCE_VERIFIER"]),
      agentSlot: a.integer().required(),
      taskType: a.string().required(),
      instructions: a.string().required(),
      status: a.enum(["PENDING", "RUNNING", "SUCCEEDED", "FAILED", "BLOCKED"]),
      resultEvidenceIds: a.string().array(),
    })
    .authorization((allow) => [allow.owner()]),
});

export type Schema = ClientSchema<typeof schema>;

export const data = defineData({
  schema,
  authorizationModes: {
    defaultAuthorizationMode: "userPool",
  },
});
