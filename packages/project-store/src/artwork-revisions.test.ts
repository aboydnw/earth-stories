const failures = vi.hoisted(() => ({ phase: "" }));
vi.mock("node:fs/promises", async (original) => {
  const fs = await original<typeof import("node:fs/promises")>();
  return {
    ...fs,
    rename: async (
      from: Parameters<typeof fs.rename>[0],
      to: Parameters<typeof fs.rename>[1],
    ) => {
      if (
        failures.phase === "before-save" &&
        String(to).endsWith("/story.json")
      ) {
        failures.phase = "";
        throw new Error("Injected before save");
      }
      if (
        failures.phase === "after-save" &&
        String(to).includes("/artwork-revisions/") &&
        JSON.parse(await fs.readFile(from, "utf8")).status === "committed"
      ) {
        failures.phase = "";
        throw new Error("Injected after save");
      }
      return fs.rename(from, to);
    },
  };
});
import { mkdtemp, rm, readFile, readdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, expect, it, vi } from "vitest";
import { makeArtworkProject } from "../../story-schema/src/test-fixtures/artwork.js";
import {
  resolveArtworkScene,
  type ArtworkChange,
} from "@earth-stories/story-schema";
import { ProjectStore } from "./store.js";
import {
  createArtworkRevision,
  prepareArtworkRestore,
} from "./artwork-revisions.js";
const roots: string[] = [];
afterEach(async () => {
  await Promise.all(
    roots.splice(0).map((p) => rm(p, { recursive: true, force: true })),
  );
});
async function setup() {
  const root = await mkdtemp(join(tmpdir(), "earth-artwork-recovery-"));
  roots.push(root);
  const store = new ProjectStore(root),
    created = await store.create({ title: "Artwork recovery" });
  const source = await store.save(created.id, {
    ...makeArtworkProject(),
    id: created.id,
    metadata: created.metadata,
  });
  const candidate = structuredClone(source),
    old = resolveArtworkScene(source, { kind: "chapter", id: "opening" });
  const scene = {
    ...structuredClone(old),
    id: "replacement",
    name: "New opening",
  };
  candidate.artworkScenes.push(scene);
  if (candidate.chapters[0]!.type === "illustrated")
    candidate.chapters[0]!.sceneId = scene.id;
  const group: ArtworkChange = {
    id: "replace",
    reason: "New artwork",
    scenes: [scene],
    removeTargets: [{ kind: "chapter", id: "opening" }],
    placements: [
      {
        kind: "chapter",
        chapterId: "opening",
        sceneId: scene.id,
        alt:
          source.chapters[0]!.type === "illustrated"
            ? source.chapters[0]!.alt
            : "",
        caption: "",
      },
    ],
    insertedChapters: [],
    textEdits: [],
  };
  const revision = createArtworkRevision(
    "a".repeat(32),
    source,
    candidate,
    group,
    "b".repeat(64),
  );
  return { root, store, source, candidate, revision };
}
it("restores committed artwork after reopening while preserving unrelated prose and sources", async () => {
  const { root, store, source, candidate, revision } = await setup();
  await store.applyEnhancement(
    source.id,
    candidate,
    source,
    undefined,
    [],
    [revision],
  );
  const reopened = new ProjectStore(root),
    saved = await reopened.read(source.id);
  saved.chapters[0]!.narrative = "Later author text";
  await reopened.save(source.id, saved);
  const summaries = await reopened.artworkRevisions(source.id);
  expect(summaries).toHaveLength(1);
  expect(summaries[0]).not.toHaveProperty("before");
  const current = await reopened.read(source.id),
    restored = await reopened.restoreArtworkPreview(source.id, revision.id, {
      expectedUpdated: current.metadata.updated,
      target: { kind: "chapter", id: "opening" },
    });
  expect(restored.kind).toBe("restore");
  if (restored.kind !== "restore") throw Error("Expected restore");
  expect(
    resolveArtworkScene(restored.project, { kind: "chapter", id: "opening" }),
  ).toEqual(source.artworkScenes[0]);
  expect(restored.project.chapters[0]!.narrative).toBe("Later author text");
  expect(restored.project.sources).toEqual(source.sources);
  expect((await reopened.read(source.id)).artworkScenes).toEqual(
    current.artworkScenes,
  );
});
it("offers an independent previous scene when the affected artwork changed", async () => {
  const { source, candidate, revision } = await setup();
  resolveArtworkScene(candidate, { kind: "chapter", id: "opening" }).name =
    "Later author change";
  const result = prepareArtworkRestore(
    candidate,
    { ...revision, status: "committed" },
    { kind: "chapter", id: "opening" },
  );
  expect(result.kind).toBe("copy-only");
  if (result.kind !== "copy-only") throw Error("Expected copy");
  expect(result.scene.id).not.toBe(source.artworkScenes[0]!.id);
  expect(result.scene.layers).toEqual(source.artworkScenes[0]!.layers);
});
it("recovers a save-before-receipt interruption exactly once", async () => {
  const { store, source, candidate, revision } = await setup();
  await store.applyEnhancement(
    source.id,
    candidate,
    source,
    undefined,
    [],
    [revision],
  );
  // Simulate the committed-marker write being interrupted after the story save.
  const path = join(
    store.projectPath(source.id),
    ".earth-stories/artwork-revisions",
    `${revision.id}.json`,
  );
  const { writeFile } = await import("node:fs/promises");
  const pending = JSON.parse(await readFile(path, "utf8"));
  pending.status = "pending";
  await writeFile(path, JSON.stringify(pending));
  expect(await store.artworkRevisions(source.id)).toHaveLength(1);
  await store.applyEnhancement(
    source.id,
    candidate,
    source,
    undefined,
    [],
    [revision],
  );
  expect(await store.artworkRevisions(source.id)).toHaveLength(1);
  expect(
    await readdir(
      join(store.projectPath(source.id), ".earth-stories/artwork-revisions"),
    ),
  ).toEqual([`${revision.id}.json`]);
});
it.each(["before-save", "after-save"])(
  "recovers an injected %s failure without exposing an orphan receipt",
  async (phase) => {
    const { store, source, candidate, revision } = await setup();
    failures.phase = phase;
    await expect(
      store.applyEnhancement(
        source.id,
        candidate,
        source,
        undefined,
        [],
        [revision],
      ),
    ).rejects.toThrow(/Injected/);
    const current = await store.read(source.id);
    expect(current.chapters).toEqual(
      phase === "before-save" ? source.chapters : candidate.chapters,
    );
    expect(await store.artworkRevisions(source.id)).toHaveLength(
      phase === "before-save" ? 0 : 1,
    );
    await store.applyEnhancement(
      source.id,
      candidate,
      source,
      undefined,
      [],
      [revision],
    );
    expect(await store.artworkRevisions(source.id)).toHaveLength(1);
    expect(
      await readdir(
        join(store.projectPath(source.id), ".earth-stories/artwork-revisions"),
      ),
    ).toEqual([`${revision.id}.json`]);
  },
);
it("rejects arbitrary receipt identifiers, symlinks, and stale restore previews", async () => {
  const { root, store, source, candidate, revision } = await setup();
  await store.applyEnhancement(
    source.id,
    candidate,
    source,
    undefined,
    [],
    [revision],
  );
  const current = await store.read(source.id);
  await expect(
    store.restoreArtworkPreview(source.id, "../story", {
      expectedUpdated: current.metadata.updated,
      target: { kind: "chapter", id: "opening" },
    }),
  ).rejects.toThrow();
  await expect(
    store.restoreArtworkPreview(source.id, revision.id, {
      expectedUpdated: source.metadata.updated,
      target: { kind: "chapter", id: "opening" },
    }),
  ).rejects.toThrow(/changed/);
  const { symlink, rename } = await import("node:fs/promises");
  const path = join(
      store.projectPath(source.id),
      ".earth-stories/artwork-revisions",
      `${revision.id}.json`,
    ),
    outside = join(root, "outside.json");
  await rename(path, outside);
  await symlink(outside, path);
  await expect(store.artworkRevisions(source.id)).rejects.toThrow(/symbolic/);
});

it.each(["list", "direct restore"])(
  "reconciles interrupted recovery by affected values on %s after an unrelated edit",
  async (entry) => {
    const { root, store, source, candidate, revision } = await setup();
    failures.phase = "after-save";
    await expect(
      store.applyEnhancement(
        source.id,
        candidate,
        source,
        undefined,
        [],
        [revision],
      ),
    ).rejects.toThrow(/Injected after save/);
    const reopened = new ProjectStore(root);
    const edited = await reopened.read(source.id);
    edited.chapters[0]!.narrative = "Unrelated text saved after interruption";
    const current = await reopened.save(source.id, edited);
    if (entry === "list")
      expect(await reopened.artworkRevisions(source.id)).toHaveLength(1);
    const result = await reopened.restoreArtworkPreview(
      source.id,
      revision.id,
      {
        expectedUpdated: current.metadata.updated,
        target: { kind: "chapter", id: "opening" },
      },
    );
    expect(result.kind).toBe("restore");
    if (result.kind !== "restore") throw Error("Expected restore");
    expect(
      resolveArtworkScene(result.project, { kind: "chapter", id: "opening" }),
    ).toEqual(source.artworkScenes[0]);
    expect(result.project.chapters[0]!.narrative).toBe(
      edited.chapters[0]!.narrative,
    );
    expect(await reopened.read(source.id)).toEqual(current);
    expect(await reopened.artworkRevisions(source.id)).toHaveLength(1);
  },
);
it.each(["scene", "supporting text"])(
  "does not confirm a pending receipt when affected %s no longer matches",
  async (affected) => {
    const { store, source, candidate, revision } = await setup();
    if (affected === "supporting text") {
      revision.before.chapterText = [
        { id: "opening", narrative: source.chapters[0]!.narrative },
      ];
      candidate.chapters[0]!.narrative = "Generated supporting text";
      revision.after.chapterText = [
        { id: "opening", narrative: candidate.chapters[0]!.narrative },
      ];
    }
    failures.phase = "after-save";
    await expect(
      store.applyEnhancement(
        source.id,
        candidate,
        source,
        undefined,
        [],
        [revision],
      ),
    ).rejects.toThrow(/Injected after save/);
    const edited = await store.read(source.id);
    if (affected === "scene")
      resolveArtworkScene(edited, { kind: "chapter", id: "opening" }).name =
        "Changed artwork";
    else edited.chapters[0]!.narrative = "Changed supporting text";
    const current = await store.save(source.id, edited);
    expect(await store.artworkRevisions(source.id)).toEqual([]);
    await expect(
      store.restoreArtworkPreview(source.id, revision.id, {
        expectedUpdated: current.metadata.updated,
        target: { kind: "chapter", id: "opening" },
      }),
    ).rejects.toThrow(/committed/);
  },
);
it("persists and restores a presentation addition without reverting later text edits", async () => {
  const { store, source: initial } = await setup();
  const source = await store.save(initial.id, {
    ...initial,
    visualSequences: [],
  });
  const section = {
    id: "shared",
    name: "Shared fjord",
    layout: "overlay" as const,
    sceneId: source.artworkScenes[0]!.id,
    transition: "fade" as const,
    mobileLayout: "stacked" as const,
    steps: [
      {
        id: "one",
        contentIds: ["opening:text", "opening:media"],
        sceneProgress: 1,
        mediaPlacement: "inline" as const,
      },
    ],
  };
  const candidate = {
    ...source,
    presentation: { version: 1 as const, sections: [section] },
  };
  const group: ArtworkChange = {
    id: "compose",
    reason: "Shared presentation",
    scenes: [],
    placements: [],
    removeTargets: [],
    insertedChapters: [],
    textEdits: [],
    presentation: { sections: [section], removeSectionIds: [] },
  };
  const revision = createArtworkRevision(
    "c".repeat(32),
    source,
    candidate,
    group,
    "d".repeat(64),
  );
  await store.applyEnhancement(
    source.id,
    candidate,
    source,
    undefined,
    [],
    [revision],
  );
  const reopened = await store.read(source.id);
  reopened.chapters[0]!.narrative = "Author revised this after enhancement.";
  const restored = prepareArtworkRestore(
    reopened,
    { ...revision, status: "committed" },
    { kind: "section", id: "shared" },
  );
  expect(restored.kind).toBe("restore");
  if (restored.kind === "restore") {
    expect(restored.project.presentation).toBeUndefined();
    expect(restored.project.chapters[0]!.narrative).toBe(
      reopened.chapters[0]!.narrative,
    );
  }
  reopened.presentation!.sections[0]!.name = "Author changed presentation";
  expect(() =>
    prepareArtworkRestore(
      reopened,
      { ...revision, status: "committed" },
      { kind: "section", id: "shared" },
    ),
  ).toThrow(/changed since/);
});
