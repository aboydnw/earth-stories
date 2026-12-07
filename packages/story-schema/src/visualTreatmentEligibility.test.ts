import { expect, it } from "vitest";
import type { StoryProject } from "./project.js";
import { wholeStoryVisualTreatmentIssue } from "./visualTreatmentEligibility.js";

const source = {
  chapters: [
    { id: "opening", type: "illustrated", title: "Arrival" },
    { id: "map", type: "map", title: "The route" },
    { id: "chart", type: "chart", title: "Wind speed" },
    { id: "credits", type: "prose", title: "How this story was built" },
  ],
} as StoryProject;

it("allows a single available illustrated chapter and companion art on a map or chart", () => {
  expect(wholeStoryVisualTreatmentIssue(source)).toBeNull();
});

it("allows companion artwork when immersive placements are occupied", () => {
  expect(
    wholeStoryVisualTreatmentIssue({
      ...source,
      visualAccents: [{ chapterId: "opening" }],
    } as StoryProject),
  ).toBeNull();
});
it("allows a map-heavy story and a short narrative", () => {
  expect(
    wholeStoryVisualTreatmentIssue({
      ...source,
      chapters: source.chapters.slice(1, 3),
    }),
  ).toBeNull();
  expect(
    wholeStoryVisualTreatmentIssue({
      ...source,
      chapters: source.chapters.slice(0, 1),
    }),
  ).toBeNull();
});
it("explains when there is no narrative beyond credits", () => {
  expect(
    wholeStoryVisualTreatmentIssue({
      ...source,
      chapters: source.chapters.slice(-1),
    }),
  ).toMatch(/narrative/i);
});
