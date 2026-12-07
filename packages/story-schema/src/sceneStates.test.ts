import { it, expect } from "vitest";
import { sceneSchema } from "./illustration.js";
import { sceneFrame } from "./sceneFrame.js";
it("switches aligned raster states independently and preserves a mask for each layer", () => {
  const scene = sceneSchema.parse({
    width: 1000,
    height: 600,
    staticProgress: 1,
    layers: [
      {
        id: "early",
        kind: "image",
        sourceId: "original",
        alt: "Early ice",
        visibleRange: { start: 0, end: 0.5 },
        maskPath: "M 0 0 L 1 0 L 1 1 Z",
      },
      {
        id: "late",
        kind: "image",
        sourceId: "derived",
        alt: "Late ice",
        visibleRange: { start: 0.5, end: 1 },
      },
    ],
  });
  expect(sceneFrame(scene, 0).map((f) => f.opacity)).toEqual([1, 0]);
  expect(sceneFrame(scene, 0.75).map((f) => f.opacity)).toEqual([0, 1]);
  expect(sceneFrame(scene, 1).map((f) => f.opacity)).toEqual([0, 1]);
  expect(scene.layers[0]!.maskPath).toBe("M 0 0 L 1 0 L 1 1 Z");
  expect(() =>
    sceneSchema.parse({
      ...scene,
      layers: [{ ...scene.layers[0], maskPath: "<script>alert(1)</script>" }],
    }),
  ).toThrow();
});
it("supports explicit unused masks and visibility ranges in structured model output", async () => {
  const { z } = await import("zod");
  const { sceneBuildResultSchema } = await import("./artworkWorkflow.js");
  expect(() =>
    sceneSchema.parse({
      width: 1000,
      height: 600,
      layers: [
        {
          id: "ice",
          kind: "image",
          sourceId: "original",
          alt: "Ice",
          maskPath: null,
          visibleRange: null,
        },
      ],
    }),
  ).not.toThrow();
  const schema = z.toJSONSchema(sceneBuildResultSchema, { target: "draft-7" });
  const inspect = (value: unknown) => {
    if (!value || typeof value !== "object") return;
    for (const [key, entry] of Object.entries(value)) {
      if (key === "items") expect(Array.isArray(entry)).toBe(false);
      if (Array.isArray(entry)) entry.forEach(inspect);
      else inspect(entry);
    }
  };
  inspect(schema);
});
