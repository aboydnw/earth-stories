import { it, expect } from "vitest";
import { mkdtemp, rm, writeFile, symlink } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { workflowStore } from "./workflow-store.js";
import { artworkWorkflowCheckpointSchema } from "@earth-stories/story-schema";
it("persists a reserved attempt across restart and rejects raw payloads and symlinks", async () => {
  const root = await mkdtemp(join(tmpdir(), "workflow-store-"));
  try {
    const state = artworkWorkflowCheckpointSchema.parse({
      workflowVersion: 1,
      runId: "run",
      sourceDigest: "a".repeat(64),
      referenceDigest: "b".repeat(64),
      rendererDigest: "c".repeat(64),
      promptDigest: "d".repeat(64),
      accountId: "account",
      modelId: "model",
      phase: "building",
      budget: {
        startedAt: 1000,
        calls: 1,
        structuralRepairs: 0,
        visualRevisions: {},
      },
      attempts: [
        {
          id: "attempt",
          runId: "run",
          role: "builder",
          state: "reserved",
          usage: null,
        },
      ],
      treatment: null,
      scenes: {},
      receipts: [],
      reviews: {},
      error: null,
    });
    await workflowStore(root).write(state);
    expect((await workflowStore(root).read())?.attempts[0]?.state).toBe(
      "reserved",
    );
    await expect(
      workflowStore(root).write({ ...state, rawResponse: "private" } as any),
    ).rejects.toThrow();
    await rm(join(root, "workflow.json"));
    await writeFile(join(root, "outside.json"), JSON.stringify(state));
    await symlink(join(root, "outside.json"), join(root, "workflow.json"));
    await expect(workflowStore(root).read()).rejects.toThrow();
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
