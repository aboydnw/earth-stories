import { describe, expect, it } from "vitest";
import { parseCsv } from "../packages/story-schema/src/csv.js";
import { tablePoints } from "../packages/viewer/src/chartSeries.js";
import { compileProject } from "../packages/publisher/src/compile.js";
import { greatSaltLakeStory } from "../apps/local-service/src/greatSaltLakeExample.js";
import { loadExampleAssetFiles } from "../apps/local-service/src/exampleAssets.js";

async function tables() {
  const files = await loadExampleAssetFiles(greatSaltLakeStory.id);
  return new Map(
    files
      .filter((f) => f.path.endsWith(".csv"))
      .map((f) => {
        const [columns, ...cells] = parseCsv(
          Buffer.from(f.contents).toString(),
        );
        return [
          f.path,
          cells.map((values) =>
            Object.fromEntries(columns.map((key, i) => [key, values[i] ?? ""])),
          ),
        ] as const;
      }),
  );
}

describe("Great Salt Lake chart delivery", () => {
  it("plots every row through the shared viewer, including the last observation", async () => {
    const csv = await tables();
    const manifest = compileProject(greatSaltLakeStory);
    for (const chapter of manifest.chapters) {
      if (chapter.type !== "chart") continue;
      const original = greatSaltLakeStory.chapters.find(
        (c) => c.id === chapter.id,
      );
      if (original?.type !== "chart") throw Error("Missing authoring chart");
      const source = greatSaltLakeStory.sources.find(
        (s) => s.id === original.sourceId,
      );
      if (source?.kind !== "csv") throw Error("Missing chart source");
      const rows = csv.get(source.path)!;
      for (const series of tablePoints(rows, chapter)) {
        expect(series.points).toHaveLength(rows.length);
        expect(series.points.at(-1)?.label).toBe(
          rows.at(-1)?.[chapter.xColumn],
        );
      }
    }
  });

  it("keeps the early high and recent low visible relative to the stated reference", async () => {
    const rows = (await tables()).get("assets/lake-levels.csv")!;
    expect(rows).toHaveLength(42);
    expect(rows[0].year).toBe("1984");
    expect(rows.at(-1)?.year).toBe("2025");
    expect(Number(rows.find((r) => r.year === "1986")!["Observed high"])).toBe(
      11.6,
    );
    expect(Number(rows.find((r) => r.year === "2022")!["Observed low"])).toBe(
      -11.5,
    );
    expect(Number(rows.find((r) => r.year === "1986")!.observed_days)).toBe(25);
    for (const row of rows) {
      expect(Number(row["Observed high"]) + 4200).toBeCloseTo(
        Number(row.maximum_elevation_ft),
      );
      expect(Number(row["Observed low"]) + 4200).toBeCloseTo(
        Number(row.minimum_elevation_ft),
      );
    }
  });

  it("groups all measurements by coordinates and retains the actual sample counts", async () => {
    const csv = await tables();
    const samples = csv.get("assets/chlorophyll-field.csv")!;
    const groups = csv.get("assets/chlorophyll-regions.csv")!;
    expect(groups).toHaveLength(3);
    for (const group of groups) {
      const values = samples
        .filter((s) => {
          const lon = Number(s.longitude),
            lat = Number(s.latitude);
          const region =
            lon >= -112.23 && lon <= -111.98 && lat >= 40.88 && lat <= 41.1
              ? "Farmington"
              : lon >= -112.42 && lon <= -112.05 && lat >= 41.25 && lat <= 41.45
                ? "Bear River"
                : "Other";
          return region === group.region;
        })
        .map((s) => Number(s.chlorophyll_ug_l))
        .sort((a, b) => a - b);
      expect(Number(group.sample_count)).toBe(values.length);
      const middle = Math.floor(values.length / 2);
      const median =
        values.length % 2
          ? values[middle]
          : (values[middle - 1] + values[middle]) / 2;
      expect(Number(group.median_chlorophyll_ug_l)).toBeCloseTo(median, 3);
    }
    expect(groups.reduce((sum, g) => sum + Number(g.sample_count), 0)).toBe(
      samples.length,
    );
  });
});
