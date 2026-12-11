import {
  workflowBudgetSchema,
  type WorkflowBudget,
} from "@earth-stories/story-schema";
export function reserveWorkflowCall(
  b: WorkflowBudget,
  now: number,
): WorkflowBudget {
  workflowBudgetSchema.parse(b);
  if (!Number.isFinite(now) || now - b.startedAt >= 900000 || now < b.startedAt)
    throw new Error("Generation time budget exhausted.");
  if (b.calls >= 36) throw new Error("Generation request budget exhausted.");
  return { ...b, calls: b.calls + 1 };
}
export function reserveStructuralRepair(b: WorkflowBudget): WorkflowBudget {
  workflowBudgetSchema.parse(b);
  if (b.structuralRepairs >= 2)
    throw new Error("Structural repair budget exhausted.");
  return { ...b, structuralRepairs: b.structuralRepairs + 1 };
}
export function reserveVisualRevision(
  b: WorkflowBudget,
  id: string,
): WorkflowBudget {
  workflowBudgetSchema.parse(b);
  if (
    (Object.hasOwn(b.visualRevisions, id) && b.visualRevisions[id]) ||
    Object.values(b.visualRevisions).reduce((a, b) => a + b, 0) >= 4
  )
    throw new Error("Visual revision budget exhausted.");
  return workflowBudgetSchema.parse({
    ...b,
    visualRevisions: { ...b.visualRevisions, [id]: 1 },
  });
}
