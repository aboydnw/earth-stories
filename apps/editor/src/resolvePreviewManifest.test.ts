import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { compileProject } from "@earth-stories/publisher/compile";
import {
  defaultSourceProvenance,
  storyProjectSchema,
} from "@earth-stories/story-schema";
import {
  previewReadinessError,
  resolvePreviewManifest,
} from "./resolvePreviewManifest";

const fixturePath = join(process.cwd(), "fixtures/field-notes/story.json");

describe("resolvePreviewManifest", () => {
  it("uses the first blocking readiness finding when compilation has no manifest", () => {
    expect(
      previewReadinessError([
        {
          id: "chapter-source-kind-map",
          area: "data",
          severity: "error",
          message: "The map cannot use this CSV source.",
          resolution: "Choose compatible data.",
        },
      ]),
    ).toBe("The map cannot use this CSV source.");
  });

  it("resolves included project assets without mutating compiler output", async () => {
    const project = storyProjectSchema.parse(
      JSON.parse(await readFile(fixturePath, "utf8")) as unknown,
    );
    const compiled = compileProject(project);
    const originalHref = compiled.assets[0]?.href;

    const resolved = resolvePreviewManifest(project, compiled);

    expect(resolved.assets[0]?.href).toBe(
      "/api/projects/field-notes/assets/data/survey-sites.geojson",
    );
    expect(compiled.assets[0]?.href).toBe(originalHref);
  });

  it("keeps absolute included paths and direct-store connected URLs intact", async () => {
    const project = storyProjectSchema.parse(
      JSON.parse(await readFile(fixturePath, "utf8")) as unknown,
    );
    const survey = project.sources.find(({ id }) => id === "survey-sites");
    if (!survey || survey.kind !== "local-geojson")
      throw new Error("Fixture local source is missing");
    survey.path = "https://example.org/survey.geojson";
    project.sources.push({
      id: "time",
      kind: "zarr",
      label: "Time",
      locator: "https://example.org/time.zarr",
      variable: "data",
      selection: {},
      timeDimension: "time",
      timesteps: [{ label: "Now", index: 0 }],
      geozarr: null,
      delivery: "connected",
      attribution: null,
      sizeBytes: null,
      provenance: defaultSourceProvenance,
    });
    project.sources.push({
      id: "rain",
      kind: "cog",
      label: "Rain",
      locator: "https://example.org/rain.tif",
      delivery: "connected",
      attribution: null,
      sizeBytes: null,
      provenance: defaultSourceProvenance,
    });

    const resolved = resolvePreviewManifest(project, compileProject(project));

    expect(resolved.assets.find(({ id }) => id === "survey-sites")?.href).toBe(
      "https://example.org/survey.geojson",
    );
    expect(resolved.assets.find(({ id }) => id === "time")?.href).toBe(
      "https://example.org/time.zarr",
    );
    expect(resolved.assets.find(({ id }) => id === "rain")?.href).toBe(
      "/api/projects/field-notes/sources/rain/content",
    );
  });

  it("rejects traversal segments in included source paths", async () => {
    const project = storyProjectSchema.parse(
      JSON.parse(await readFile(fixturePath, "utf8")) as unknown,
    );
    const survey = project.sources.find(({ id }) => id === "survey-sites");
    if (!survey || survey.kind !== "local-geojson")
      throw new Error("Fixture local source is missing");
    survey.path = "../private.geojson";

    expect(() =>
      resolvePreviewManifest(project, compileProject(project)),
    ).toThrow(/path traversal/i);
  });
});

it("uses the public URL for unsaved connections instead of a missing service record", async () => {
  const project = storyProjectSchema.parse(
    JSON.parse(await readFile(fixturePath, "utf8")),
  );
  const saved = structuredClone(project);
  project.sources.push({
    id: "new-boundaries",
    kind: "pmtiles",
    tileType: "vector",
    label: "Boundaries",
    locator: "https://example.org/boundaries.pmtiles",
    delivery: "connected",
    attribution: null,
    sizeBytes: null,
    provenance: defaultSourceProvenance,
  });
  const manifest = compileProject(project);
  expect(
    resolvePreviewManifest(project, manifest, saved).assets.find(
      (a) => a.id === "new-boundaries",
    )?.href,
  ).toBe("https://example.org/boundaries.pmtiles");
  expect(
    resolvePreviewManifest(project, manifest, project).assets.find(
      (a) => a.id === "new-boundaries",
    )?.href,
  ).toContain("/sources/new-boundaries/content");
});
