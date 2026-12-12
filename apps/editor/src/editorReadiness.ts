import type {
  AuthoringReadiness,
  ReadinessArea,
} from "@earth-stories/publisher/readiness";
import type { WorkflowStage } from "@earth-stories/ui";
import type { PublicationReadinessState } from "./usePublicationReadiness";

type WorkflowArea = Exclude<ReadinessArea, "sharing">;

const labels: Record<WorkflowArea, string> = {
  story: "Story",
  chapters: "Chapters",
  data: "Data",
  preview: "Preview",
  publish: "Publish",
};

const workflowOrder: WorkflowArea[] = [
  "story",
  "chapters",
  "data",
  "preview",
  "publish",
];

export function workflowStages(
  readiness: AuthoringReadiness,
  options: {
    previewReviewed?: boolean;
    preflight?: PublicationReadinessState;
  } = {},
): WorkflowStage[] {
  const states = { ...readiness.stages };
  const descriptions: Partial<Record<ReadinessArea, string>> = {};
  if (readiness.manifest && !options.previewReviewed) {
    states.preview = "current";
    states.publish = "blocked";
    descriptions.preview = "Review again";
  } else if (readiness.manifest) {
    const serverFindings =
      options.preflight?.status === "ready"
        ? options.preflight.result?.issues
        : null;
    if (!serverFindings) {
      states.publish = "current";
      descriptions.publish = "Checks required";
    } else {
      const publishFindings = serverFindings.filter(
        ({ area }) => area !== "sharing",
      );
      if (publishFindings.some(({ severity }) => severity === "error")) {
        states.publish = "blocked";
      } else {
        if (publishFindings.some(({ severity }) => severity === "warning")) {
          states.publish = "current";
          descriptions.publish = "Needs review";
        } else {
          states.publish = "complete";
          descriptions.publish = "Ready";
        }
      }
    }
  }
  return workflowOrder.map((id) => ({
    id,
    label: labels[id],
    state: states[id],
    description: descriptions[id],
  }));
}
