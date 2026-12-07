import { expect, it } from "vitest";
import {
  resolveArtworkScene,
  type ArtworkChangeSet,
  type ArtworkScope,
} from "@earth-stories/story-schema";
import { makeArtworkProject } from "../../../../packages/story-schema/src/test-fixtures/artwork.js";
import { digestBytes } from "./candidate.js";
import { buildArtworkCandidate } from "./artwork-changes.js";
export function replacementFixture() {
  const source = makeArtworkProject();
  const target = { kind: "chapter" as const, id: "opening" };
  const changes: ArtworkChangeSet = {
    version: 1,
    sourceDigest: digestBytes(JSON.stringify(source)),
    selectedIds: ["replace-opening"],
    groups: [
      {
        id: "replace-opening",
        reason: "Use the supplied visual style",
        scenes: [
          {
            ...structuredClone(resolveArtworkScene(source, target)),
            id: "replacement-opening",
            name: "New opening",
          },
        ],
        removeTargets: [target],
        placements: [
          {
            kind: "chapter",
            chapterId: "opening",
            sceneId: "replacement-opening",
            alt: "New opening",
            caption: "",
          },
        ],
        insertedChapters: [],
        textEdits: [],
      },
    ],
  };
  const scope: ArtworkScope = {
    mode: "replace",
    chapterIds: ["opening"],
    replacementTargets: [target],
  };
  return { source, changes, scope };
}
it("rejects replacement outside the author's selected targets", () => {
  const { source, changes } = replacementFixture();
  expect(() =>
    buildArtworkCandidate(
      source,
      changes,
      { mode: "add", chapterIds: ["opening"], replacementTargets: [] },
      [],
    ),
  ).toThrow(/selected artwork/i);
});
it("replaces exactly the selected use and preserves source content", () => {
  const { source, changes, scope } = replacementFixture();
  const before = structuredClone(source);
  source.visualSequences![0]!.sceneId =
    source.chapters[0]!.type === "illustrated"
      ? source.chapters[0]!.sceneId
      : "";
  const candidate = buildArtworkCandidate(
    source,
    { ...changes, sourceDigest: digestBytes(JSON.stringify(source)) },
    scope,
    [],
  );
  expect(
    resolveArtworkScene(candidate.project, { kind: "chapter", id: "opening" })
      .id,
  ).toBe("replacement-opening");
  expect(
    resolveArtworkScene(candidate.project, {
      kind: "sequence",
      id: "fjord-sequence",
    }),
  ).toEqual(source.artworkScenes[0]);
  for (const field of [
    "metadata",
    "sources",
    "publication",
    "basemap",
  ] as const)
    expect(candidate.project[field]).toEqual(before[field]);
  expect(candidate.project.chapters[0]!.narrative).toBe(
    before.chapters[0]!.narrative,
  );
  expect(candidate.project.artworkScenes.slice(0, 2)).toEqual(
    before.artworkScenes,
  );
});
it("deselects back to the exact source without dropping unused original scenes", () => {
  const { source, changes, scope } = replacementFixture();
  expect(
    buildArtworkCandidate(source, { ...changes, selectedIds: [] }, scope, [])
      .project,
  ).toEqual(source);
});
it("rejects duplicate, unknown and competing groups even when deselected", () => {
  const { source, changes, scope } = replacementFixture();
  expect(() =>
    buildArtworkCandidate(
      source,
      { ...changes, selectedIds: ["unknown"] },
      scope,
      [],
    ),
  ).toThrow();
  expect(() =>
    buildArtworkCandidate(
      source,
      {
        ...changes,
        selectedIds: [changes.selectedIds[0]!, changes.selectedIds[0]!],
      },
      scope,
      [],
    ),
  ).toThrow();
  const other = structuredClone(changes.groups[0]!);
  other.id = "second";
  other.scenes[0]!.id = "second-scene";
  expect(() =>
    buildArtworkCandidate(
      source,
      { ...changes, groups: [...changes.groups, other], selectedIds: [] },
      scope,
      [],
    ),
  ).toThrow(/compete/);
});
it("rejects stale source and indirect modification of a shared registry scene", () => {
  const { source, changes, scope } = replacementFixture();
  expect(() =>
    buildArtworkCandidate(
      { ...source, metadata: { ...source.metadata, title: "Changed" } },
      changes,
      scope,
      [],
    ),
  ).toThrow(/digest/);
  changes.groups[0]!.scenes[0]!.id = source.artworkScenes[0]!.id;
  expect(() => buildArtworkCandidate(source, changes, scope, [])).toThrow(
    /registered scenes/,
  );
});
it("requires exact bounded supporting prose edits", () => {
  const { source, changes, scope } = replacementFixture();
  changes.groups[0]!.textEdits = [
    {
      chapterId: "opening",
      before: "original",
      after: "illustrated",
      reason: "Connect the new artwork",
      visualChapterId: "opening",
    },
  ];
  expect(
    buildArtworkCandidate(source, changes, scope, []).project.chapters[0]!
      .narrative,
  ).toBe("The illustrated narrative.");
  changes.groups[0]!.textEdits[0]!.before = "not present";
  expect(() => buildArtworkCandidate(source, changes, scope, [])).toThrow(
    /exact passage/,
  );
  changes.groups[0]!.textEdits[0]!.before = "x".repeat(241);
  expect(() => buildArtworkCandidate(source, changes, scope, [])).toThrow();
});
it("removes chapter artwork as prose without removing the narrative chapter", () => {
  const { source, changes, scope } = replacementFixture();
  const group = changes.groups[0]!;
  group.placements = [
    {
      kind: "accent",
      accent: {
        id: "companion",
        chapterId: "opening",
        placement: "trailing",
        alt: "Companion",
        sceneId: "replacement-opening",
      },
    },
  ];
  // The existing enclosing sequence must also be explicitly selected and removed.
  group.removeTargets.push({ kind: "sequence", id: "fjord-sequence" });
  scope.replacementTargets.push({ kind: "sequence", id: "fjord-sequence" });
  const result = buildArtworkCandidate(source, changes, scope, []);
  expect(result.project.chapters[0]).toEqual({
    id: "opening",
    type: "prose",
    title: source.chapters[0]!.title,
    narrative: source.chapters[0]!.narrative,
  });
});
it("refuses overlapping placements and unsupported image sources", () => {
  const { source, changes, scope } = replacementFixture();
  changes.groups[0]!.placements.push({
    kind: "accent",
    accent: {
      id: "overlap",
      chapterId: "opening",
      placement: "trailing",
      alt: "Overlap",
      sceneId: "replacement-opening",
    },
  });
  expect(() => buildArtworkCandidate(source, changes, scope, [])).toThrow();
  changes.groups[0]!.placements.pop();
  changes.groups[0]!.scenes[0]!.layers = [
    {
      ...source.artworkScenes[1]!.layers[0]!,
      kind: "image",
      sourceId: "missing",
      alt: "Missing",
    },
  ];
  expect(() => buildArtworkCandidate(source, changes, scope, [])).toThrow(
    /unavailable image/,
  );
});
it("rejects unknown insertion anchors and credits-only additions", () => {
  const { source, changes, scope } = replacementFixture();
  const group = changes.groups[0]!;
  group.insertedChapters = [
    {
      afterChapterId: "missing",
      chapter: {
        id: "interlude",
        type: "illustrated",
        title: "Art",
        narrative: "",
        alt: "Art",
        caption: "",
        sceneId: "replacement-opening",
      },
    },
  ];
  expect(() => buildArtworkCandidate(source, changes, scope, [])).toThrow(
    /selected original chapter/,
  );
  const credits = structuredClone(source);
  credits.chapters[0]!.title = "Credits";
  group.removeTargets = [];
  group.placements = [];
  group.insertedChapters[0]!.afterChapterId = null;
  expect(() =>
    buildArtworkCandidate(
      credits,
      { ...changes, sourceDigest: digestBytes(JSON.stringify(credits)) },
      { mode: "add", chapterIds: ["opening"], replacementTargets: [] },
      [],
    ),
  ).toThrow(/credits/);
});
it("keeps measured map state and source attribution byte-for-byte", async () => {
  const { readFile } = await import("node:fs/promises"),
    { parseStoryProject } = await import("@earth-stories/story-schema");
  const source = parseStoryProject(
    JSON.parse(
      await readFile(
        new URL("../../../../fixtures/field-notes/story.json", import.meta.url),
        "utf8",
      ),
    ),
  );
  const chapter = source.chapters.find((c) => c.type === "prose")!,
    scene = replacementFixture().changes.groups[0]!.scenes[0]!;
  const group = {
    ...replacementFixture().changes.groups[0]!,
    removeTargets: [],
    placements: [
      {
        kind: "chapter" as const,
        chapterId: chapter.id,
        sceneId: scene.id,
        alt: "Illustrative",
        caption: "",
      },
    ],
  };
  const result = buildArtworkCandidate(
    source,
    {
      version: 1,
      sourceDigest: digestBytes(JSON.stringify(source)),
      groups: [group],
      selectedIds: [group.id],
    },
    { mode: "add", chapterIds: [chapter.id], replacementTargets: [] },
    [],
  );
  expect(result.project.chapters.filter((c) => c.type === "map")).toEqual(
    source.chapters.filter((c) => c.type === "map"),
  );
  expect(result.project.sources).toEqual(source.sources);
  expect(result.project.publication).toEqual(source.publication);
});
it("treats replacement text literally and enforces the aggregate text limit", () => {
  const { source, changes, scope } = replacementFixture();
  changes.groups[0]!.textEdits = [
    {
      chapterId: "opening",
      before: "original",
      after: "$&",
      reason: "Literal label",
      visualChapterId: "opening",
    },
  ];
  expect(
    buildArtworkCandidate(source, changes, scope, []).project.chapters[0]!
      .narrative,
  ).toBe("The $& narrative.");
  const groups = Array.from({ length: 2 }, (_, i) => {
    const id = `p${i}`;
    source.chapters.push({
      id,
      type: "prose",
      title: id,
      narrative: "x".repeat(240),
    });
    return {
      id,
      reason: "Context",
      scenes: [{ ...changes.groups[0]!.scenes[0]!, id: `s${i}` }],
      removeTargets: [],
      placements: [
        {
          kind: "chapter" as const,
          chapterId: id,
          sceneId: `s${i}`,
          alt: "Art",
          caption: "",
        },
      ],
      insertedChapters: [],
      textEdits: [
        {
          chapterId: id,
          before: "x".repeat(240),
          after: "y".repeat(360),
          reason: "Context",
          visualChapterId: id,
        },
      ],
    };
  });
  expect(() =>
    buildArtworkCandidate(
      source,
      {
        version: 1,
        sourceDigest: digestBytes(JSON.stringify(source)),
        groups,
        selectedIds: groups.map((g) => g.id),
      },
      { mode: "add", chapterIds: ["p0", "p1"], replacementTargets: [] },
      [],
    ),
  ).toThrow(/600/);
});
