import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import {
  storyProjectSchema,
  sourcePresentationSchema,
  toComposedProject,
} from "@earth-stories/story-schema";
import { compileProject } from "./compile.js";
import { referencedSourceIds } from "./chapterSources.js";
function fixture() {
  const project = storyProjectSchema.parse(
    JSON.parse(readFileSync("fixtures/field-notes/story.json", "utf8")),
  );
  const source = project.sources[0]!;
  project.sources = ["a", "b"].map((id) => ({
    ...source,
    id,
    kind: "cog" as const,
    locator: `data/${id}.tif`,
    presentation: sourcePresentationSchema.parse({
      rasterMode: "categorical",
      categoryColors: { "1": "#ff8800" },
      categoryLabels: { "1": "Candidate" },
    }),
    provenance: {
      ...source.provenance,
      scientificEvidence: { trainingCount: 0, limitations: "Example only" },
    },
  }));
  project.chapters = [
    {
      id: "annual",
      type: "map",
      title: "Annual results",
      narrative: "",
      sourceId: "a",
      camera: { center: [0, 0], zoom: 2, bearing: 0, pitch: 0 },
      rasterTimeline: {
        frames: [
          { id: "first", sourceId: "a", label: "2019" },
          { id: "last", sourceId: "b", label: "2025" },
        ],
        initialFrameId: "first",
        comparison: {
          leftFrameId: "first",
          rightFrameId: "last",
          position: 0.4,
        },
      },
    },
  ];
  project.visualSequences = undefined;
  project.visualAccents = undefined;
  project.presentation = undefined;
  project.contentBindings = undefined;
  return project;
}
it("round trips and compiles every scientific frame deterministically", () => {
  const project = fixture();
  const stored = toComposedProject(project);
  expect(stored.schema).toBe("earth-stories/project/v7");
  const reopened = storyProjectSchema.parse(stored);
  expect(referencedSourceIds(reopened.chapters[0]!, reopened)).toEqual([
    "a",
    "b",
  ]);
  const manifest = compileProject(reopened);
  expect(manifest.schema).toBe("earth-stories/publication/v6");
  expect(manifest.chapters[0]).toMatchObject({
    rasterTimeline: {
      frames: [
        { id: "first", assetId: "a", label: "2019" },
        { id: "last", assetId: "b", label: "2025" },
      ],
      comparison: { position: 0.4 },
    },
  });
  expect(manifest.assets.map((a) => a.id)).toEqual(["a", "b"]);
  expect(manifest.assets[0]).toMatchObject({
    presentation: { categoryLabels: { "1": "Candidate" } },
    provenance: { scientificEvidence: { trainingCount: 0 } },
  });
  expect(compileProject(reopened).build.id).toBe(manifest.build.id);
  expect(() =>
    storyProjectSchema.parse({ ...stored, schema: "earth-stories/project/v6" }),
  ).toThrow();
});
it("rejects missing and nonraster timeline frames", () => {
  const project = fixture();
  project.sources.pop();
  expect(() => compileProject(project)).toThrow(/b|raster|source/i);
  const wrong = fixture();
  wrong.sources[1] = {
    ...wrong.sources[1]!,
    kind: "local-geojson",
    path: "data/b.geojson",
  };
  expect(() => compileProject(wrong)).toThrow(/COG|raster/i);
});

it("includes comparison labels and escaped scientific evidence in the archive", async () => {
  const { buildArchivalHtml } = await import("./archive.js");
  const project = fixture();
  project.sources[0]!.provenance.scientificEvidence!.limitations =
    "<script>unsafe</script>";
  const html = await buildArchivalHtml({
    project,
    manifest: compileProject(project),
    projectDirectory: "/tmp",
    exportedAt: "2026-12-17",
  });
  expect(html).toContain("2019 (left), 2025 (right)");
  expect(html).toContain("&lt;script&gt;unsafe&lt;/script&gt;");
  expect(html).toContain("<dt>Training sample count</dt><dd>0</dd>");
});
