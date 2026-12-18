import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { storyProjectSchema, sourcePresentationSchema } from "./project.js";
import { toComposedProject } from "./compositionProject.js";
import { categoricalPresentation } from "./categoricalPreparation.js";

it("preserves scientific category meaning through normalized persistence with a feature version", () => {
  const project = storyProjectSchema.parse(
    JSON.parse(readFileSync("fixtures/field-notes/story.json", "utf8")),
  );
  project.sources[0]!.presentation = sourcePresentationSchema.parse({
    categoryColors: { "1": "#ff8000" },
    categoryLabels: { "1": "Candidate" },
    rasterMode: "categorical",
  });
  const stored = toComposedProject(project);
  expect(stored.schema).toBe("earth-stories/project/v7");
  const reopened = storyProjectSchema.parse(stored);
  expect(reopened.sources[0]!.presentation).toMatchObject({
    categoryLabels: { "1": "Candidate" },
    rasterMode: "categorical",
  });
});
it("retains worker class labels without inventing meaning for unlabeled classes", () => {
  expect(
    categoricalPresentation({
      categories: [
        { value: 0, color: "#008000", label: "Not flagged" },
        { value: 1, color: "#ff8000" },
      ],
    }),
  ).toMatchObject({ categoryLabels: { "0": "Not flagged", "1": "1" } });
});

it("preserves supplied scientific evidence without inventing missing fields", () => {
  const project = storyProjectSchema.parse(
    JSON.parse(readFileSync("fixtures/field-notes/story.json", "utf8")),
  );
  (project.sources[0]!.provenance as any).scientificEvidence = {
    model: "Example model",
    trainingCount: 0,
    limitations: "Not independent validation",
  };
  const stored = toComposedProject(project);
  expect(stored.schema).toBe("earth-stories/project/v7");
  expect(
    (storyProjectSchema.parse(stored).sources[0]!.provenance as any)
      .scientificEvidence,
  ).toEqual({
    model: "Example model",
    trainingCount: 0,
    limitations: "Not independent validation",
  });
});
