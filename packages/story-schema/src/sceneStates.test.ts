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
        visibleRange: [0, 0.5],
        maskPath: "M 0 0 L 1 0 L 1 1 Z",
      },
      {
        id: "late",
        kind: "image",
        sourceId: "derived",
        alt: "Late ice",
        visibleRange: [0.5, 1],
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
