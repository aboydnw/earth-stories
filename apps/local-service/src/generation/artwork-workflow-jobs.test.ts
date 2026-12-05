import { it, expect } from "vitest";
import { mkdtemp, rm } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { ProjectStore } from "@earth-stories/project-store";
import {
  type RenderReceipt,
  type GenerationJob,
} from "@earth-stories/story-schema";
import { GenerationJobs } from "./jobs.js";
import { mockArtworkWorkflow } from "./workflow-fixture.js";
import { digestBytes } from "./candidate.js";
it("creates a reviewed story, binds changed selection acknowledgement and keeps old artwork recoverable", async () => {
  const root = await mkdtemp(join(tmpdir(), "workflow-jobs-")),
    store = new ProjectStore(root),
    mock = mockArtworkWorkflow();
  const renderer = {
    capability: async () => ({ available: true }),
    fingerprint: async () => "b".repeat(64),
    image: async () => "data:image/png;base64,AA==",
    render: async ({
      candidate,
      targets,
      overview,
    }: any): Promise<RenderReceipt> => ({
      candidateDigest: candidate.digest,
      rendererDigest: "b".repeat(64),
      targets,
      sceneDigests: Object.fromEntries(
        candidate.project.artworkScenes.map((s: any) => [
          s.id,
          digestBytes(JSON.stringify(s)),
        ]),
      ),
      frames: [
        {
          id: `frame-${candidate.digest}`,
          target: targets[0],
          view: "desktop",
          mode: overview ? "overview" : "still",
          progress: [0],
          artifactDigest: "c".repeat(64),
          path: `previews/${"c".repeat(64)}.png`,
        },
      ],
      unavailable: [],
    }),
  };
  const jobs = new GenerationJobs(store, mock.provider, {
    viewerDirectory: root,
    renderer: () => renderer,
  });
  async function ready(id: string) {
    let j: GenerationJob;
    for (let n = 0; n < 200; n++) {
      j = await jobs.get(id);
      if (j.stage === "failed") throw Error(j.error ?? "failed");
      if (j.stage === "ready") return j;
      await new Promise((r) => setTimeout(r, 10));
    }
    throw Error("Workflow did not finish");
  }
  try {
    await store.initialize();
    await jobs.initialize();
    const brief = {
      title: "Glacier",
      audience: "Public",
      takeaway: "",
      narrative: "",
      visualDirection: "Glacier",
      references: [],
      requestedOutputs: ["illustration", "animation"],
    };
    const created = await ready((await jobs.start(brief)).id);
    expect(created.workflow?.reviewStatus).toBe("complete");
    expect(mock.events).toEqual([
      "director",
      "builder",
      "reviewer",
      "builder",
      "reviewer",
      "reviewer",
    ]);
    const accepted = await jobs.accept(created.id, {
      expectedDigest: created.candidate!.digest,
    });
    const original = await store.read(accepted.projectId);
    const changed = await ready(
      (
        await jobs.start(
          {
            ...brief,
            artworkScope: {
              mode: "replace",
              chapterIds: ["opening"],
              replacementTargets: [{ kind: "chapter", id: "opening" }],
            },
          },
          original.id,
        )
      ).id,
    );
    await jobs.selectChanges(changed.id, {
      expectedDigest: changed.candidate!.digest,
      selectedIds: [],
    });
    const empty = await jobs.get(changed.id);
    const selected = await jobs.selectChanges(changed.id, {
      expectedDigest: empty.candidate!.digest,
      selectedIds: changed.artworkChanges!.selectedIds,
    });
    await expect(
      jobs.accept(changed.id, { expectedDigest: selected.candidate!.digest }),
    ).rejects.toThrow(/acknowledgement/);
    await expect(
      jobs.accept(changed.id, {
        expectedDigest: empty.candidate!.digest,
        acknowledgeVisualFindings: true,
      }),
    ).rejects.toThrow(/digest/);
    await jobs.accept(changed.id, {
      expectedDigest: selected.candidate!.digest,
      acknowledgeVisualFindings: true,
    });
    await jobs.discard(changed.id);
    expect(await store.artworkRevisions(original.id)).toHaveLength(1);
  } finally {
    await jobs.close();
    await rm(root, { recursive: true, force: true });
  }
});
