import { describe, expect, it } from "vitest";
import * as api from "./index.js";
import { makeArtworkProject } from "./test-fixtures/artwork.js";
function fixture() {
  const p = makeArtworkProject();
  p.visualSequences = [];
  p.chapters.push({
    id: "facts",
    type: "chart",
    title: "Evidence",
    narrative: "Measured change.",
    sourceId: "csv",
    chartType: "line",
    series: { kind: "table" },
    xColumn: "year",
    yColumn: "value",
  });
  return p;
}
function composition() {
  return {
    version: 1 as const,
    sections: [
      {
        id: "fjord",
        name: "The fjord",
        layout: "overlay" as const,
        sceneId: "legacy-sequence-0",
        transition: "fade" as const,
        mobileLayout: "stacked" as const,
        steps: [
          {
            id: "start",
            contentIds: ["opening:text", "opening:media"],
            sceneProgress: 0,
            mediaPlacement: "inline" as const,
          },
          {
            id: "end",
            contentIds: ["facts:text", "facts:media"],
            sceneProgress: 1,
            mediaPlacement: "stage" as const,
          },
        ],
      },
    ],
  };
}
describe("presentation integrity and editing", () => {
  it("splits a passage without copying words and retains its boundaries after an edit", () => {
    expect(api.splitContentPassage).toBeTypeOf("function");
    const p = fixture();
    p.chapters[0]!.narrative = "First.\n\nSecond.";
    const split = api.splitContentPassage(
      p,
      "opening:text",
      8,
      "second-passage",
    );
    expect(
      api
        .projectContent(split)
        .filter((b) => b.kind === "text")
        .map((b) => b.markdown),
    ).toEqual(["First.\n\n", "Second.", "Measured change."]);
    const edited = structuredClone(split);
    edited.chapters[0]!.narrative = "First updated.\n\nSecond.";
    const next = api.reconcilePresentation(split, edited);
    expect(
      api.projectContent(next).find((b) => b.id === "second-passage"),
    ).toEqual({ id: "second-passage", kind: "text", markdown: "Second." });
    expect(next.chapters[0]!.narrative).toBe("First updated.\n\nSecond.");
  });
  it("connects illustration and chart content without changing the chapter source", () => {
    expect(api.validatePresentation).toBeTypeOf("function");
    const p = { ...fixture(), presentation: composition() };
    expect(api.validatePresentation(p)).toEqual([]);
    expect(api.resetPresentation(p).chapters).toEqual(p.chapters);
    expect(api.resetPresentation(p).artworkScenes).toEqual(p.artworkScenes);
    expect(
      api.toComposedProject(api.parseStoryProject(p)).presentation,
    ).toEqual(composition());
  });
  it("rejects missing, overlapping, skipped and out of order content and missing scenes", () => {
    expect(api.validatePresentation).toBeTypeOf("function");
    for (const ids of [
      ["absent"],
      ["opening:text", "opening:text"],
      ["opening:text", "facts:media"],
      ["facts:media", "opening:text"],
    ]) {
      const presentation = composition();
      presentation.sections[0]!.steps = [
        {
          id: "bad",
          contentIds: ids,
          sceneProgress: 0,
          mediaPlacement: "inline",
        },
      ];
      expect(
        api.validatePresentation({ ...fixture(), presentation }).length,
      ).toBeGreaterThan(0);
    }
    const presentation = composition();
    presentation.sections[0]!.sceneId = "missing";
    expect(
      api.validatePresentation({ ...fixture(), presentation }).length,
    ).toBeGreaterThan(0);
  });
  it("reconciles deletion without losing the remaining content or artwork", () => {
    expect(api.reconcilePresentation).toBeTypeOf("function");
    const p = { ...fixture(), presentation: composition() };
    const result = api.reconcilePresentation(p, {
      ...p,
      chapters: p.chapters.slice(0, 1),
    });
    expect(result.presentation!.sections[0]!.steps.map((s) => s.id)).toEqual([
      "start",
    ]);
    expect(result.artworkScenes).toEqual(p.artworkScenes);
    expect(api.validatePresentation(result)).toEqual([]);
  });
  it("keeps new chapters in the flow and preserves word edits", () => {
    expect(api.reconcilePresentation).toBeTypeOf("function");
    const p = { ...fixture(), presentation: composition() };
    const next = structuredClone(p);
    next.chapters.splice(1, 0, {
      id: "new",
      type: "prose",
      title: "New passage",
      narrative: "New words.",
    });
    next.chapters[0]!.narrative = "Changed by the author.";
    const result = api.reconcilePresentation(p, next);
    expect(result.chapters).toEqual(next.chapters);
    expect(api.validatePresentation(result)).toEqual([]);
    expect(
      result.presentation!.sections[0]!.steps.flatMap((s) => s.contentIds),
    ).toContain("new:text");
  });
});

it("rejects a shared section overlapping one chapter of a retained multi-chapter sequence", () => {
  const p = fixture();
  p.chapters[1] = {
    id: "facts",
    type: "prose",
    title: "Later",
    narrative: "Later words.",
  };
  p.visualSequences = [
    {
      ...makeArtworkProject().visualSequences![0]!,
      steps: [
        { chapterId: "opening", start: 0, end: 0.5 },
        { chapterId: "facts", start: 0.5, end: 1 },
      ],
    },
  ];
  const presentation = composition();
  presentation.sections[0]!.steps = presentation.sections[0]!.steps.slice(0, 1);
  const candidate = { ...p, presentation };
  expect(() => api.parseStoryProject(candidate)).toThrow(
    /existing visual sequence/,
  );
  expect(p.visualSequences[0]!.steps).toHaveLength(2);
  expect(() =>
    api.parseStoryProject({ ...candidate, visualSequences: [] }),
  ).not.toThrow();
});
