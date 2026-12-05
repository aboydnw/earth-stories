import { expect, it } from "vitest";
import { inspectVisualTreatment } from "./visual-treatment.js";
import type { StoryPlan, StoryProject } from "@earth-stories/story-schema";
const source = {
  chapters: [
    { id: "intro", type: "prose", title: "Arrival" },
    { id: "formation", type: "scrolly", title: "Formation" },
    { id: "peak", type: "scrolly", title: "Peak" },
    { id: "landfall", type: "scrolly", title: "Landfall" },
    { id: "chart", type: "chart", title: "Wind speed" },
    { id: "credits", type: "prose", title: "How this story was built" },
  ],
} as StoryProject;
const scene = { layers: [{ kind: "path", pathData: "M 0 0 L 1 0 L .5 1 Z" }] };
const opening = {
  id: "opening",
  scene,
  steps: [{ chapterId: "intro", start: 0, end: 1 }],
};
const plan = {
  chapters: [
    { id: "interlude", type: "illustrated", scene, afterChapterId: "landfall" },
  ],
  visualSequences: [opening],
  visualAccents: [
    { id: "companion", chapterId: "peak", scene, placement: "trailing" },
  ],
} as StoryPlan;
it("accepts one purposeful sequence without inserted chapters or accents", () => {
  expect(
    inspectVisualTreatment(
      { ...plan, chapters: [], visualAccents: [] },
      source,
    ),
  ).toEqual([]);
});
it("rejects credits-only decoration and an empty treatment", () => {
  expect(
    inspectVisualTreatment(
      { ...plan, chapters: [], visualSequences: [], visualAccents: [] },
      source,
    ).length,
  ).toBeGreaterThan(0);
  expect(
    inspectVisualTreatment(
      {
        ...plan,
        chapters: [],
        visualSequences: [],
        visualAccents: [{ ...plan.visualAccents![0]!, chapterId: "credits" }],
      },
      source,
    ).length,
  ).toBeGreaterThan(0);
});
it("allows short stories and map-heavy narrative without placement quotas", () => {
  expect(
    inspectVisualTreatment(
      { ...plan, chapters: [], visualAccents: [] },
      { ...source, chapters: source.chapters.slice(0, 1) },
    ),
  ).toEqual([]);
  expect(
    inspectVisualTreatment(
      { ...plan, chapters: [], visualSequences: [] },
      source,
    ),
  ).toEqual([]);
});

it("keeps a continuous map group intact", () => {
  expect(
    inspectVisualTreatment(
      { ...plan, chapters: [{ ...plan.chapters[0]!, afterChapterId: "peak" }] },
      source,
    ).join(" "),
  ).toMatch(/map group/);
});

it("counts narrative titles and IDs that merely mention references or how landscapes were built", () => {
  const narrative = {
    chapters: [
      { id: "intro", type: "prose", title: "How the river built its delta" },
      {
        id: "references-to-1927-flood",
        type: "prose",
        title: "Evidence of the flood",
      },
      { id: "end", type: "prose", title: "Changing coast" },
    ],
  } as StoryProject;
  const distributed = {
    ...plan,
    chapters: [
      { ...plan.chapters[0]!, afterChapterId: "references-to-1927-flood" },
    ],
    visualAccents: [{ ...plan.visualAccents![0]!, chapterId: "end" }],
  };
  expect(inspectVisualTreatment(distributed, narrative)).toEqual([]);
});

it.each([3, 4, 5, 6])(
  "accepts distributed artwork across %i narrative chapters",
  (count) => {
    const chapters = Array.from({ length: count }, (_, i) => ({
      id: `chapter-${i}`,
      type: "prose",
      title: `Chapter ${i + 1}`,
    }));
    const distributed = {
      ...plan,
      visualSequences: [
        {
          ...plan.visualSequences![0]!,
          steps: [{ chapterId: chapters[0]!.id, start: 0, end: 1 }],
        },
      ],
      chapters: [
        {
          ...plan.chapters[0]!,
          afterChapterId: chapters[Math.floor(count / 2)]!.id,
        },
      ],
      visualAccents: [
        { ...plan.visualAccents![0]!, chapterId: chapters[count - 1]!.id },
      ],
    };
    expect(
      inspectVisualTreatment(distributed, { chapters } as StoryProject),
    ).toEqual([]);
  },
);
