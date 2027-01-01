import { mkdtemp, mkdir, writeFile, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { buildPublication } from "@earth-stories/publisher/build";
import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { compileProject } from "@earth-stories/publisher";
import { compileFocusedChapter } from "@earth-stories/publisher/focused-preview";
import { findExampleStory } from "./examples.js";
import { loadExampleAssetFiles } from "./exampleAssets.js";
import { storyProjectSchema } from "@earth-stories/story-schema";

describe("Great Salt Lake ecological evidence", () => {
  it("builds a publication with every referenced local asset", async () => {
    const p = storyProjectSchema.parse(findExampleStory("great-salt-lake"));
    const root = await mkdtemp(join(tmpdir(), "gsl-ecology-"));
    try {
      const project = join(root, "project");
      await mkdir(project);
      await writeFile(join(project, "story.json"), JSON.stringify(p));
      for (const f of await loadExampleAssetFiles(p.id)) {
        const target = join(project, f.path);
        await mkdir(dirname(target), { recursive: true });
        await writeFile(target, f.contents);
      }
      const output = join(root, "publication");
      const manifest = await buildPublication({
        projectDirectory: project,
        outputDirectory: output,
      });
      expect(manifest.chapters).toHaveLength(p.chapters.length);
      for (const asset of manifest.assets) {
        if (asset.delivery === "included") {
          expect(
            (await readFile(join(output, asset.href))).length,
          ).toBeGreaterThan(0);
        }
      }
    } finally {
      await rm(root, { recursive: true, force: true });
    }
  });

  it("includes all eight narrative sections and compiles each chapter for preview", () => {
    const p = storyProjectSchema.parse(findExampleStory("great-salt-lake"));
    for (const id of [
      "opening",
      "playback",
      "habitats",
      "food-web",
      "salinity",
      "upstream",
      "exposed-shore",
      "close",
    ]) {
      expect(p.chapters.some((c) => c.id === id)).toBe(true);
    }
    expect(p.sources.map((s) => s.id)).toEqual(
      expect.arrayContaining([
        "lake-levels",
        "chlorophyll-field",
        "shrimp-sampling",
        "wetland-habitats",
        "snow-2022",
        "snow-2023",
      ]),
    );
    for (const c of p.chapters)
      expect(compileFocusedChapter(p, c.id).status).toBe("ready");
    expect(compileProject(p).chapters).toHaveLength(p.chapters.length);
  });

  it("bundles every source, preserves factual provenance and validates chart columns", async () => {
    const p = storyProjectSchema.parse(findExampleStory("great-salt-lake"));
    const files = await loadExampleAssetFiles(p.id);
    const evidenceFile = files.find((f) => f.path === "assets/evidence.json");
    expect(evidenceFile).toBeDefined();
    const evidence = JSON.parse(Buffer.from(evidenceFile!.contents).toString());
    for (const entry of evidence.assets) {
      const file = files.find((f) => f.path === `assets/${entry.file}`);
      expect(file, entry.file).toBeDefined();
      expect(createHash("sha256").update(file!.contents).digest("hex")).toBe(
        entry.sha256,
      );
      expect(entry.sourceUrl).toMatch(/^https:/);
      expect(entry.transformations.length).toBeGreaterThan(0);
    }
    for (const file of files.filter((f) => f.path.endsWith(".geojson"))) {
      const data = JSON.parse(Buffer.from(file.contents).toString());
      expect(data.type).toBe("FeatureCollection");
      expect(data.features.length).toBeGreaterThan(0);
    }
    const samples = JSON.parse(
      Buffer.from(
        files.find((f) => f.path === "assets/chlorophyll-stations.geojson")!
          .contents,
      ).toString(),
    );
    expect(
      samples.features.some(
        (f: { properties: { station: string } }) =>
          f.properties.station === "0",
      ),
    ).toBe(true);
    for (const s of p.sources) {
      const path =
        "path" in s ? s.path : "locator" in s ? s.locator : undefined;
      if (path?.startsWith("assets/"))
        expect(
          files.some((f) => f.path === path),
          path,
        ).toBe(true);
      expect(s.provenance?.sourceUrl).toMatch(/^https:/);
    }
    for (const c of p.chapters) {
      if (c.type === "image") expect(c.alt.length).toBeGreaterThan(20);
      if (c.type !== "chart") continue;
      const s = p.sources.find((s) => s.id === c.sourceId);
      if (!s || s.kind !== "csv") throw Error("Missing chart table");
      const csv = Buffer.from(
        files.find((f) => f.path === s.path)!.contents,
      ).toString();
      const header = csv.split(/\r?\n/)[0].split(",");
      expect(header).toContain(c.xColumn);
      expect(header).toContain(c.yColumn);
    }
  });
});
