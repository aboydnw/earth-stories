import { createHash } from "node:crypto";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { ProjectStore } from "@earth-stories/project-store";
import { compileProject } from "@earth-stories/publisher";
import { parseStoryProject } from "@earth-stories/story-schema";
import { exampleCatalog, findExampleStory } from "./examples.js";
import { loadExampleAssetFiles } from "./exampleAssets.js";
import { portedExampleStories } from "./portedExamples.js";

const inventory = [
  ["ocean-floor", 9],
  ["cities-from-space", 6],
  ["ocean-and-forest", 8],
  ["lahaina", 6],
  ["high-places", 8],
  ["rain-from-orbit", 6],
  ["storks-year", 6],
] as const;

describe("standalone example ports", () => {
  it.each(inventory)(
    "materializes and compiles %s with %i chapters",
    async (id, count) => {
      const template = findExampleStory(id)!;
      const before = JSON.stringify(template);
      const files = await loadExampleAssetFiles(template.id);
      const root = await mkdtemp(join(tmpdir(), "earth-example-port-"));
      try {
        const store = new ProjectStore(root);
        const saved = await store.createFromTemplate(template, files);
        const reopened = await store.createFromTemplate(template, files);
        expect(reopened.id).toBe(saved.id);
        expect(saved.chapters).toHaveLength(count);
        const publication = compileProject(saved);
        expect(publication.chapters.map((c) => c.id)).toEqual(
          saved.chapters.map((c) => c.id),
        );
        expect(publication.publication.theme).toBe("article");
        expect(JSON.stringify(publication)).not.toMatch(
          /pub-a8e102|cng-sandbox\.(?:com|org)|\/api\/datasets/,
        );
        for (const source of saved.sources) {
          const path =
            "path" in source
              ? source.path
              : source.delivery === "included"
                ? source.locator
                : null;
          if (path)
            expect(
              (await readFile(join(root, saved.id, path))).length,
            ).toBeGreaterThan(0);
        }
        expect(JSON.stringify(template)).toBe(before);
      } finally {
        await rm(root, { recursive: true, force: true });
      }
    },
  );

  it("accounts for all nine upstream stories without duplicating existing editions", () => {
    expect(portedExampleStories).toHaveLength(7);
    const catalog = exampleCatalog().stories;
    const ids = catalog.map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of [
      "antakya",
      "point-cloud",
      ...inventory.map(([id]) => id),
    ]) {
      expect(ids.filter((value) => value === id)).toHaveLength(1);
      expect(catalog.find((s) => s.id === id)?.authoringConnectivity).toBe(
        "network-required",
      );
    }
  });

  it("pins raw rainfall indices to the three checked observations and stop positions", () => {
    const story = findExampleStory("rain-from-orbit")!;
    const rain = story.sources.find((s) => s.kind === "zarr")!;
    expect(rain.timesteps).toEqual([
      { index: 309320, label: "2017-08-23T04:00:00Z" },
      { index: 309415, label: "2017-08-25T03:30:00Z" },
      { index: 309510, label: "2017-08-27T03:00:00Z" },
    ]);
    expect(
      story.chapters
        .filter((c) => c.type === "scrolly")
        .map((c) => c.temporalPosition),
    ).toEqual([0, 0.5, 1]);
    expect(story.chapters[2]?.title).toBe("Before landfall");
  });

  it("retains imagery projection/licensing and original flyover keyframes", () => {
    const imagery = findExampleStory("lahaina")!.sources;
    expect(imagery).toHaveLength(3);
    for (const source of imagery) {
      expect(source.kind).toBe("cog");
      expect(source.provenance.licenseName).toBe("CC BY-NC 4.0");
      if (source.kind === "cog") expect(source.cog?.epsg).toBe(32604);
    }
    const flyover = findExampleStory("high-places")!.chapters.find(
      (c) => c.type === "flyover",
    )!;
    expect(flyover.keyframes.length).toBeGreaterThanOrEqual(3);
    for (const id of ["ocean-floor", "high-places"]) {
      const globe = findExampleStory(id)!.chapters.find(
        (c) => "camera" in c && c.camera.globe,
      );
      expect(globe?.type).toBe("map");
    }
    expect(flyover.keyframes.every((k) => k.terrain?.enabled)).toBe(true);
    expect(
      parseStoryProject(findExampleStory("high-places")).chapters,
    ).toHaveLength(8);
  });

  it("bundles a verifiable real track with matching coordinates and ordered UTC seconds", async () => {
    const story = findExampleStory("storks-year")!;
    expect(
      story.chapters
        .filter((c) => c.type === "map" || c.type === "scrolly")
        .every((c) => c.temporalPosition === 1),
    ).toBe(true);
    const files = await loadExampleAssetFiles("example-storks-year");
    const trackBytes = files.find((f) =>
      f.path.endsWith("stork-track.json"),
    )!.contents;
    const provenance = JSON.parse(
      files
        .find((f) => f.path.endsWith("provenance.json"))!
        .contents.toString(),
    );
    const track = JSON.parse(trackBytes.toString()).tracks[0];
    expect(createHash("sha256").update(trackBytes).digest("hex")).toBe(
      provenance.trackSha256,
    );
    expect(track.path).toHaveLength(provenance.includedFixes);
    expect(track.timestamps).toHaveLength(track.path.length);
    expect(track.path.length).toBeGreaterThan(50_000);
    expect(new Date(track.timestamps[0] * 1000).toISOString()).toBe(
      "2020-08-10T09:15:47.000Z",
    );
    expect(new Date(track.timestamps.at(-1) * 1000).toISOString()).toBe(
      "2021-10-11T20:00:08.000Z",
    );
    expect(
      track.timestamps.every(
        (t: number, i: number) =>
          Number.isFinite(t) && (i === 0 || t >= track.timestamps[i - 1]),
      ),
    ).toBe(true);
    expect(
      track.path.every(
        ([x, y]: number[]) =>
          Number.isFinite(x) &&
          Number.isFinite(y) &&
          Math.abs(x!) <= 180 &&
          Math.abs(y!) <= 90,
      ),
    ).toBe(true);
  });
});
