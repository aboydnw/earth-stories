import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, expect, it, vi } from "vitest";
import { ProjectStore } from "@earth-stories/project-store";
import {
  createArtworkScene,
  sceneSchema,
  type GenerationProvider,
  type ArtworkChange,
} from "@earth-stories/story-schema";
import { GenerationJobs } from "./jobs.js";
const roots: string[] = [];
afterEach(async () => {
  await Promise.all(
    roots.splice(0).map((p) => rm(p, { recursive: true, force: true })),
  );
});
const brief = {
  title: "River",
  audience: "Public",
  takeaway: "",
  narrative: "",
  visualDirection: "River",
  references: [],
  requestedOutputs: ["illustration"],
};
function group(id: string, chapterId: string): ArtworkChange {
  return {
    id,
    reason: `Illustrate ${chapterId}`,
    scenes: [
      createArtworkScene(
        sceneSchema.parse({
          width: 1000,
          height: 600,
          layers: [
            { id: "shape", kind: "path", pathData: "M 0 0 L 1 0 L 1 1 Z" },
          ],
        }),
        `${id}-scene`,
        id,
      ),
    ],
    removeTargets: [],
    placements: [
      {
        kind: "chapter",
        chapterId,
        sceneId: `${id}-scene`,
        alt: "River",
        caption: "Illustrative",
      },
    ],
    insertedChapters: [],
    textEdits: [],
  };
}
async function setup() {
  const root = await mkdtemp(join(tmpdir(), "earth-artwork-selection-"));
  roots.push(root);
  const store = new ProjectStore(root);
  let source = await store.create({ title: "River" });
  source = await store.save(source.id, {
    ...source,
    chapters: [
      {
        id: "opening",
        type: "prose",
        title: "Opening",
        narrative: "Original text",
      },
      {
        id: "ending",
        type: "prose",
        title: "Ending",
        narrative: "Original ending",
      },
    ],
  });
  const provider: GenerationProvider = {
    configured: true,
    plan: vi.fn(),
    planArtwork: vi.fn(async () => ({
      groups: [group("first", "opening"), group("last", "ending")],
      warnings: [],
      usage: { calls: 1 },
    })),
  };
  const jobs = new GenerationJobs(store, provider);
  await jobs.initialize();
  return { jobs, store, source, provider };
}
it("selects and accepts exactly the reviewed candidate and rejects stale digests", async () => {
  const { jobs, store, source } = await setup();
  const started = await jobs.start(brief, source.id);
  await jobs.whenIdle();
  const ready = await jobs.get(started.id);
  expect(ready.stage, ready.error ?? "").toBe("ready");
  const selected = await jobs.selectChanges(started.id, {
    expectedDigest: ready.candidate!.digest,
    selectedIds: ["first"],
  });
  expect(selected.candidate!.project.chapters[1]!.type).toBe("prose");
  await expect(
    jobs.accept(started.id, { expectedDigest: ready.candidate!.digest }),
  ).rejects.toThrow(/digest|review/);
  await expect(jobs.accept(started.id)).rejects.toThrow(/digest|review/);
  const accepted = await jobs.accept(started.id, {
    expectedDigest: selected.candidate!.digest,
  });
  expect((await store.read(accepted.projectId)).chapters).toEqual(
    selected.candidate!.project.chapters,
  );
  expect(
    await jobs.accept(started.id, {
      expectedDigest: selected.candidate!.digest,
    }),
  ).toEqual(accepted);
});
it("allows empty review selection but never applies it", async () => {
  const { jobs, source } = await setup();
  const started = await jobs.start(brief, source.id);
  await jobs.whenIdle();
  const ready = await jobs.get(started.id);
  const empty = await jobs.selectChanges(started.id, {
    expectedDigest: ready.candidate!.digest,
    selectedIds: [],
  });
  expect(empty.candidate!.project).toEqual(source);
  await expect(
    jobs.accept(started.id, { expectedDigest: empty.candidate!.digest }),
  ).rejects.toThrow(/select|choose/i);
});
it("rejects unauthorized replacement output and does not fall back to add", async () => {
  const { jobs, source, provider } = await setup();
  provider.planArtwork = vi.fn(async () => ({
    groups: [
      {
        ...group("first", "opening"),
        removeTargets: [{ kind: "chapter" as const, id: "opening" }],
      },
    ],
    warnings: [],
    usage: {},
  }));
  const started = await jobs.start(brief, source.id);
  await jobs.whenIdle();
  expect((await jobs.get(started.id)).stage).toBe("failed");
  expect(provider.plan).not.toHaveBeenCalled();
});
it("keeps recovery after deleting the accepted generation record", async () => {
  const { jobs, store, source, provider } = await setup();
  const existing = group("original", "opening");
  source.artworkScenes.push(...existing.scenes);
  source.chapters[0] = {
    ...source.chapters[0]!,
    type: "illustrated",
    sceneId: existing.scenes[0]!.id,
    alt: "Original",
    caption: "",
  };
  const saved = await store.save(source.id, source);
  provider.planArtwork = vi.fn(async () => ({
    groups: [
      {
        ...group("replacement", "opening"),
        removeTargets: [{ kind: "chapter" as const, id: "opening" }],
      },
    ],
    warnings: [],
    usage: {},
  }));
  const started = await jobs.start(
    {
      ...brief,
      artworkScope: {
        mode: "replace",
        chapterIds: ["opening"],
        replacementTargets: [{ kind: "chapter", id: "opening" }],
      },
    },
    source.id,
  );
  await jobs.whenIdle();
  const ready = await jobs.get(started.id);
  expect(ready.stage, ready.error ?? "").toBe("ready");
  await jobs.accept(started.id, { expectedDigest: ready.candidate!.digest });
  await jobs.discard(started.id);
  const current = await store.read(source.id);
  current.chapters[1]!.narrative = "Later prose";
  const edited = await store.save(source.id, current);
  const revisions = await store.artworkRevisions(source.id);
  expect(revisions).toHaveLength(1);
  const result = await store.restoreArtworkPreview(
    source.id,
    revisions[0]!.id,
    {
      expectedUpdated: edited.metadata.updated,
      target: { kind: "chapter", id: "opening" },
    },
  );
  expect(result.kind).toBe("restore");
  if (result.kind !== "restore") throw Error("Expected restore");
  expect(result.project.chapters[0]).toEqual(saved.chapters[0]);
  expect(result.project.chapters[1]!.narrative).toBe("Later prose");
});
it("rejects unknown replacement targets before spending a model call", async () => {
  const { jobs, source, provider } = await setup();
  await expect(
    jobs.start(
      {
        ...brief,
        artworkScope: {
          mode: "replace",
          chapterIds: ["opening"],
          replacementTargets: [{ kind: "chapter", id: "missing" }],
        },
      },
      source.id,
    ),
  ).rejects.toThrow(/selected artwork|missing/i);
  expect(provider.planArtwork).not.toHaveBeenCalled();
});
