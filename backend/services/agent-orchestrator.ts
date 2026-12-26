/**
 * Deterministic REPLIXOR MVP task planner.
 * This creates a plan only; it does not claim that any agent executed.
 */
export type AgentRole = "TESTER" | "ANALYZER" | "EVIDENCE_VERIFIER";
export type TaskStatus = "PENDING" | "BLOCKED";

export interface PlannedAgentTask {
  taskId: string;
  investigationId: string;
  agentRole: AgentRole;
  agentSlot: number;
  taskType: string;
  instructions: string;
  status: TaskStatus;
  dependsOn: string[];
}

export function createInvestigationTaskPlan(
  investigationId: string,
): PlannedAgentTask[] {
  if (!/^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/.test(investigationId)) {
    throw new Error("Invalid investigationId");
  }

  const specs: Array<{
    role: AgentRole;
    slot: number;
    type: string;
    instructions: string;
  }> = [
    { role: "TESTER", slot: 1, type: "CRASH_REPRODUCTION", instructions: "Attempt controlled reproduction using the supplied crash input. Record exact command, environment, exit status, signal and raw logs. Do not infer root cause." },
    { role: "TESTER", slot: 2, type: "INDEPENDENT_REPRODUCTION", instructions: "Independently repeat the reproduction procedure. Record deviations and outcome separately; do not copy the first tester's result." },
    { role: "ANALYZER", slot: 1, type: "BINARY_CRASH_ANALYSIS", instructions: "Analyze available binary metadata and crash artifacts. Produce observations with provenance and evidence references; label hypotheses explicitly." },
    { role: "ANALYZER", slot: 2, type: "INDEPENDENT_ANALYSIS", instructions: "Independently inspect the supplied artifacts and challenge unsupported interpretations. Do not treat hypotheses as facts." },
    { role: "EVIDENCE_VERIFIER", slot: 1, type: "INDEPENDENT_EVIDENCE_REVIEW", instructions: "Review evidence integrity, provenance, claim-to-evidence links and reproducibility records. Reject unsupported claims; do not rely on agent conclusions alone." },
  ];

  const taskIds = specs.map((s) => `${investigationId}:${s.role}:${s.slot}`);
  const upstream = taskIds.slice(0, 4);

  return specs.map((s, index) => ({
    taskId: taskIds[index],
    investigationId,
    agentRole: s.role,
    agentSlot: s.slot,
    taskType: s.type,
    instructions: s.instructions,
    status: index === 4 ? "BLOCKED" : "PENDING",
    dependsOn: index === 4 ? upstream : [],
  }));
}

/** The verifier can be unblocked only after all four upstream tasks succeed. */
export function canStartEvidenceVerifier(
  tasks: Array<Pick<PlannedAgentTask, "taskId" | "agentRole" | "agentSlot"> & { status: string }>,
): boolean {
  const required = ["TESTER:1", "TESTER:2", "ANALYZER:1", "ANALYZER:2"];
  return required.every((key) => {
    const [role, slot] = key.split(":");
    return tasks.some((task) =>
      task.agentRole === role &&
      task.agentSlot === Number(slot) &&
      task.status === "SUCCEEDED"
    );
  });
}
