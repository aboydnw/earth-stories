import { it, expect } from "vitest";
import {
  artworkChangeSchema,
  storyDesignSchema,
  type StoryProject,
} from "@earth-stories/story-schema";
import { makeArtworkProject } from "../../../../packages/story-schema/src/test-fixtures/artwork.js";
import { buildArtworkCandidate } from "./artwork-changes.js";
import { digestBytes } from "./candidate.js";
function withoutSequence() {
  const source = makeArtworkProject();
  source.visualSequences = [];
  return source;
}
function proposed(source: StoryProject) {
  const scene = {
    ...source.artworkScenes[0]!,
    id: "fresh",
    name: "Shared fjord",
  };
  return {
    id: "compose",
    reason: "Connect the narrative with one landscape.",
    scenes: [scene],
    removeTargets: [],
    placements: [],
    insertedChapters: [],
    textEdits: [],
    presentation: {
      sections: [
        {
          id: "whole",
          name: "Shared landscape",
          layout: "overlay",
          sceneId: "fresh",
          transition: "fade",
          mobileLayout: "stacked",
          steps: source.chapters.map((c, i) => ({
            id: `step-${i}`,
            contentIds: [
              `${c.id}:text`,
              ...(c.type === "prose" ? [] : [`${c.id}:media`]),
            ],
            sceneProgress: i,
            mediaPlacement: "inline",
          })),
        },
      ],
      removeSectionIds: [],
      design: storyDesignSchema.parse({ palette: { background: "#faf3e5" } }),
    },
  };
}
it("applies shared presentation and design without rewriting content or forcing a new chapter", () => {
  const source = withoutSequence();
  const group = artworkChangeSchema.parse(proposed(source));
  const result = buildArtworkCandidate(
    source,
    {
      version: 1,
      sourceDigest: digestBytes(JSON.stringify(source)),
      groups: [group],
      selectedIds: ["compose"],
    },
    { mode: "add", chapterIds: ["opening"], replacementTargets: [] },
    [],
  );
  expect(result.project.chapters).toEqual(source.chapters);
  expect(result.project.presentation?.sections[0]?.sceneId).toBe("fresh");
  expect(result.project.presentation?.design?.palette?.background).toBe(
    "#faf3e5",
  );
});
it("rejects a global design change from partial scope and preserves unchecked groups", () => {
  const source = withoutSequence();
  source.chapters.push({
    id: "other",
    type: "prose",
    title: "Other",
    narrative: "Do not touch.",
  });
  const input = proposed(source);
  input.presentation.sections[0]!.steps.pop();
  const group = artworkChangeSchema.parse(input);
  const changes = {
    version: 1 as const,
    sourceDigest: digestBytes(JSON.stringify(source)),
    groups: [group],
    selectedIds: [],
  };
  expect(() =>
    buildArtworkCandidate(
      source,
      changes,
      { mode: "add", chapterIds: ["opening"], replacementTargets: [] },
      [],
    ),
  ).toThrow(/whole story|all chapters/i);
  const result = buildArtworkCandidate(
    source,
    changes,
    { mode: "add", chapterIds: ["opening", "other"], replacementTargets: [] },
    [],
  );
  expect(result.project).toEqual(source);
});
it("rejects overlapping independently selectable sections and out-of-order protected text", () => {
  const source = withoutSequence();
  const first = proposed(source);
  delete (first.presentation as { design?: unknown }).design;
  const second = structuredClone(first);
  second.id = "second";
  second.scenes[0]!.id = "second-scene";
  second.presentation.sections[0]!.id = "second-section";
  second.presentation.sections[0]!.sceneId = "second-scene";
  const changes = {
    version: 1 as const,
    sourceDigest: digestBytes(JSON.stringify(source)),
    groups: [
      artworkChangeSchema.parse(first),
      artworkChangeSchema.parse(second),
    ],
    selectedIds: [],
  };
  expect(() =>
    buildArtworkCandidate(
      source,
      changes,
      { mode: "add", chapterIds: ["opening"], replacementTargets: [] },
      [],
    ),
  ).toThrow(/compete|more than once/);
  first.presentation.sections[0]!.steps[0]!.contentIds.reverse();
  expect(() =>
    buildArtworkCandidate(
      source,
      { ...changes, groups: [artworkChangeSchema.parse(first)] },
      { mode: "add", chapterIds: ["opening"], replacementTargets: [] },
      [],
    ),
  ).toThrow(/reading order/);
});
it("supports a separately selectable appearance change with no invented artwork", () => {
  const source = withoutSequence();
  const input = proposed(source);
  input.scenes = [];
  input.presentation.sections = [];
  const group = artworkChangeSchema.parse(input);
  const candidate = buildArtworkCandidate(
    source,
    {
      version: 1,
      sourceDigest: digestBytes(JSON.stringify(source)),
      groups: [group],
      selectedIds: [group.id],
    },
    { mode: "add", chapterIds: ["opening"], replacementTargets: [] },
    [],
  );
  expect(candidate.project.artworkScenes).toEqual(source.artworkScenes);
  expect(candidate.project.presentation?.design?.surface).toBe("plain");
});
it("uses reference art for direction without forcing the original into a scene, while honoring explicit display", async () => {
  const { validateArtworkDeliverables } = await import("./artwork-changes.js");
  const source = withoutSequence(),
    group = artworkChangeSchema.parse(proposed(source));
  const brief = {
    title: "Fjord",
    audience: "",
    takeaway: "",
    narrative: "",
    visualDirection: "Match the reference",
    references: [],
    requestedOutputs: ["illustration" as const],
  };
  const asset = {
    id: "reference",
    path: `assets/${"a".repeat(64)}.png`,
    digest: "a".repeat(64),
    sizeBytes: 100,
    mediaType: "image/png" as const,
    model: "",
    prompt: "",
    origin: "supplied" as const,
    usage: "reference" as const,
  };
  expect(() =>
    validateArtworkDeliverables([group], brief, [asset]),
  ).not.toThrow();
  expect(() =>
    validateArtworkDeliverables([group], brief, [
      { ...asset, usage: "display" },
    ]),
  ).toThrow(/explicitly marked/);
  const result = buildArtworkCandidate(
    source,
    {
      version: 1,
      sourceDigest: digestBytes(JSON.stringify(source)),
      groups: [group],
      selectedIds: [group.id],
    },
    { mode: "add", chapterIds: ["opening"], replacementTargets: [] },
    [asset],
  );
  expect(result.project.sources.some((s) => s.id === "reference")).toBe(true);
  expect(result.assets.map((a) => a.id)).toContain("reference");
  expect(
    result.project.artworkScenes
      .flatMap((s) => s.layers)
      .some((l) => l.kind === "image" && l.sourceId === "reference"),
  ).toBe(false);
});
it("treats a model null design as no change in partial scope", () => {
  const source = withoutSequence();
  source.chapters.push({
    id: "other",
    type: "prose",
    title: "Other",
    narrative: "Keep.",
  });
  source.presentation = {
    version: 1,
    sections: [],
    design: storyDesignSchema.parse({ font: "system" }),
  };
  const input = proposed(source);
  input.presentation.sections[0]!.steps.pop();
  const group = artworkChangeSchema.parse({
    ...input,
    presentation: { ...input.presentation, design: null, resetDesign: false },
  });
  const candidate = buildArtworkCandidate(
    source,
    {
      version: 1,
      sourceDigest: digestBytes(JSON.stringify(source)),
      groups: [group],
      selectedIds: [group.id],
    },
    { mode: "add", chapterIds: ["opening"], replacementTargets: [] },
    [],
  );
  expect(candidate.project.presentation?.design).toEqual(
    source.presentation.design,
  );
});

it("requires explicit sequence replacement before composing across existing artwork", () => {
  const source = makeArtworkProject();
  const group = artworkChangeSchema.parse(proposed(source));
  const changes = {
    version: 1 as const,
    sourceDigest: digestBytes(JSON.stringify(source)),
    groups: [group],
    selectedIds: [group.id],
  };
  expect(() =>
    buildArtworkCandidate(
      source,
      changes,
      { mode: "add", chapterIds: ["opening"], replacementTargets: [] },
      [],
    ),
  ).toThrow(/existing visual sequence/);
  group.removeTargets = [{ kind: "sequence", id: "fjord-sequence" }];
  expect(() =>
    buildArtworkCandidate(
      source,
      changes,
      { mode: "add", chapterIds: ["opening"], replacementTargets: [] },
      [],
    ),
  ).toThrow();
  const candidate = buildArtworkCandidate(
    source,
    changes,
    {
      mode: "replace",
      chapterIds: ["opening"],
      replacementTargets: group.removeTargets,
    },
    [],
  );
  expect(candidate.project.visualSequences).toEqual([]);
  expect(candidate.project.presentation?.sections).toHaveLength(1);
  expect(candidate.project.chapters).toEqual(source.chapters);
  expect(source.visualSequences).toHaveLength(1);
});
