import { describe, expect, it } from "vitest";
import type {
  AuthoringReadiness,
  ReadinessFinding,
} from "@earth-stories/publisher/readiness";
import { workflowStages } from "./editorReadiness";
import type { PublicationReadinessState } from "./usePublicationReadiness";

const manifest = {} as AuthoringReadiness["manifest"] & object;
const idle: PublicationReadinessState = {
  status: "idle",
  result: null,
  error: null,
  key: null,
};

function readiness(
  findings: ReadinessFinding[] = [],
  compiled = true,
): AuthoringReadiness {
  return {
    manifest: compiled ? manifest : null,
    findings,
    stages: {
      story: "complete",
      chapters: "complete",
      data: "optional",
      preview: compiled ? "complete" : "blocked",
      publish: findings.some(({ severity }) => severity === "error")
        ? "blocked"
        : "current",
      sharing: findings.some(({ severity }) => severity === "error")
        ? "blocked"
        : "current",
    },
  };
}

describe("editor workflow stages", () => {
  it("projects preview receipts and current server checks into stage states", () => {
    expect(workflowStages(readiness(), { previewReviewed: false })).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ id: "preview", state: "current" }),
        expect.objectContaining({ id: "publish", state: "blocked" }),
      ]),
    );
    expect(
      workflowStages(readiness(), {
        previewReviewed: true,
        preflight: {
          ...idle,
          status: "ready",
          result: {
            ready: true,
            issues: [],
            projectId: "p",
            buildId: "b",
            estimatedIncludedBytes: 0,
            requiredDownloadBytes: 0,
            unknownDownloadSizes: 0,
            availableDiskBytes: null,
            needsBuildInternet: false,
            needsRuntimeInternet: true,
            includedAssets: 0,
            connectedAssets: 0,
            profile: "connected",
          },
        },
      }),
    ).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: "publish",
          state: "complete",
          description: "Ready",
        }),
      ]),
    );
  });

  it("keeps sharing findings inside Publish instead of adding a workflow stage", () => {
    const stages = workflowStages(readiness(), {
      previewReviewed: true,
      preflight: {
        ...idle,
        status: "ready",
        result: {
          ready: true,
          issues: [
            {
              id: "share-card",
              area: "sharing",
              severity: "warning",
              message: "This story has no usable link preview image.",
            },
          ],
          projectId: "p",
          buildId: "b",
          estimatedIncludedBytes: 0,
          requiredDownloadBytes: 0,
          unknownDownloadSizes: 0,
          availableDiskBytes: null,
          needsBuildInternet: false,
          needsRuntimeInternet: true,
          includedAssets: 0,
          connectedAssets: 0,
          profile: "connected",
        },
      },
    });
    expect(stages.map(({ id }) => id)).toEqual([
      "story",
      "chapters",
      "data",
      "preview",
      "publish",
    ]);
    expect(stages).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: "publish",
          state: "complete",
          description: "Ready",
        }),
      ]),
    );
  });
});
