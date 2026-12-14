import { expect, it } from "vitest";
import { projectChapterSchema } from "./project.js";
import { publicationChapterSchema } from "./publication.js";

const base = {
  id: "stop",
  type: "scrolly",
  title: "Stop",
  narrative: "",
  camera: { center: [0, 0], zoom: 2, pitch: 0, bearing: 0 },
};
it("accepts legacy stops and preserves explicit tour boundaries in both contracts", () => {
  const project = { ...base, sourceId: "data" };
  const publication = {
    ...base,
    assetId: "data",
    overlayAssetIds: [],
    transition: "fly-to",
    overlayPosition: "left",
  };
  for (const [schema, value] of [
    [projectChapterSchema, project],
    [publicationChapterSchema, publication],
  ] as const) {
    expect(schema.parse(value)).not.toHaveProperty("tourId");
    expect(schema.parse({ ...value, tourId: "tour" })).toHaveProperty(
      "tourId",
      "tour",
    );
    expect(schema.safeParse({ ...value, tourId: "" }).success).toBe(false);
  }
});
