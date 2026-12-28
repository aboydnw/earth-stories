import { expect, it } from "vitest";
import {
  rasterTimelineSchema,
  mapReferencedSourceIds,
} from "./rasterTimeline.js";
const frames = [
  { id: "a", sourceId: "year-19", label: "2019" },
  { id: "b", sourceId: "year-25", label: "2025" },
];
it("validates stable initial and distinct comparison frames", () => {
  const timeline = {
    frames,
    initialFrameId: "a",
    comparison: { leftFrameId: "a", rightFrameId: "b", position: 0.5 },
  };
  expect(rasterTimelineSchema.parse(timeline)).toEqual(timeline);
  expect(
    rasterTimelineSchema.safeParse({ ...timeline, initialFrameId: "missing" })
      .success,
  ).toBe(false);
  expect(
    rasterTimelineSchema.safeParse({
      ...timeline,
      comparison: { leftFrameId: "a", rightFrameId: "a", position: 0.5 },
    }).success,
  ).toBe(false);
  expect(
    rasterTimelineSchema.safeParse({
      ...timeline,
      frames: [frames[0], frames[0]],
    }).success,
  ).toBe(false);
});
it("collects noninitial frame references without confusing them with overlays", () => {
  expect(
    mapReferencedSourceIds({
      sourceId: "year-19",
      overlaySourceIds: ["points"],
      rasterTimeline: { frames, initialFrameId: "a" },
    }),
  ).toEqual(["year-19", "points", "year-25"]);
});
