import { expect, it } from "vitest";
import { parseStoryProject, storyProjectSchema } from "./project.js";
import { listArtworkPlacements, resolveArtworkScene } from "./artwork.js";
import {
  makeArtworkProject,
  legacyArtworkProject,
} from "./test-fixtures/artwork.js";

it("resolves sharing by stable identity after chapters are reordered", () => {
  const p = makeArtworkProject();
  const chapter = p.chapters[0]!;
  if (chapter.type !== "illustrated") throw new Error("fixture");
  p.chapters.push({ ...chapter, id: "another" });
  p.chapters.reverse();
  const parsed = parseStoryProject(p);
  expect(
    resolveArtworkScene(parsed, { kind: "chapter", id: "another" }),
  ).toEqual(resolveArtworkScene(parsed, { kind: "chapter", id: "opening" }));
  expect(listArtworkPlacements(parsed)).toHaveLength(3);
  expect(() =>
    resolveArtworkScene(parsed, { kind: "chapter", id: "missing" }),
  ).toThrow(/not found/);
});
it("rejects unresolved and duplicate scene identities", () => {
  const p = makeArtworkProject();
  expect(
    storyProjectSchema.safeParse({ ...p, artworkScenes: [] }).success,
  ).toBe(false);
  expect(
    storyProjectSchema.safeParse({
      ...p,
      artworkScenes: [...p.artworkScenes, p.artworkScenes[0]],
    }).success,
  ).toBe(false);
});
it("rejects ambiguous group membership and names", () => {
  for (const groups of [
    [{ id: "g", name: "Group", layerIds: ["missing"] }],
    [{ id: "old-shape", name: "Group", layerIds: ["old-shape"] }],
    [{ id: "g", name: "Group", layerIds: ["old-shape", "old-shape"] }],
    [
      { id: "g", name: "Group", layerIds: ["old-shape"] },
      { id: "g2", name: "Group", layerIds: ["old-shape"] },
    ],
    [{ id: "g", name: " ", layerIds: ["old-shape"] }],
  ]) {
    const p = makeArtworkProject();
    p.artworkScenes[0]!.groups = groups;
    expect(storyProjectSchema.safeParse(p).success).toBe(false);
  }
});
it("truncates inferred names without truncating authored text or alt", () => {
  const raw = legacyArtworkProject();
  raw.chapters[0]!.alt = "x".repeat(1000);
  const p = parseStoryProject(raw);
  expect(p.artworkScenes[0]?.name).toHaveLength(200);
  expect(p.chapters[0]).toMatchObject({ alt: "x".repeat(1000) });
});
it.each(["v1", "v2", "v3"])(
  "round trips %s without changing stable IDs",
  (version) => {
    const raw = legacyArtworkProject();
    const { visualSequences, ...base } = raw;
    const p = parseStoryProject({
      ...base,
      schema: `earth-stories/project/${version}`,
      chapters: [
        { id: "text", type: "prose", title: "Title", narrative: "Words" },
      ],
    });
    expect(p.schema).toBe("earth-stories/project/v4");
    expect(p.chapters[0]?.id).toBe("text");
    expect(parseStoryProject(JSON.parse(JSON.stringify(p)))).toEqual(p);
  },
);
