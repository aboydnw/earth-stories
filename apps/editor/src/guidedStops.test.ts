import { expect, it } from "vitest";
import type { ProjectChapter } from "@earth-stories/story-schema";
import {
  tourStops,
  captureStop,
  moveStop,
  chapterGroups,
  preserveTourGroups,
} from "./guidedStops";
const camera = {
  center: [0, 0] as [number, number],
  zoom: 2,
  bearing: 0,
  pitch: 0,
};
const stop = (id: string): ProjectChapter => ({
  id,
  type: "scrolly",
  title: id,
  narrative: "",
  sourceId: "data",
  camera,
});
const chapters: ProjectChapter[] = [
  { id: "intro", type: "prose", title: "", narrative: "" },
  stop("one"),
  stop("two"),
  { id: "end", type: "prose", title: "", narrative: "" },
  stop("other"),
];
it("finds only the contiguous tour and reorders without touching other chapters", () => {
  expect(tourStops(chapters, "two").map((c) => c.id)).toEqual(["one", "two"]);
  expect(moveStop(chapters, "two", -1).map((c) => c.id)).toEqual([
    "intro",
    "two",
    "one",
    "end",
    "other",
  ]);
  expect(moveStop(chapters, "one", -1)).toEqual(chapters);
});
it("captures a new stop without overwriting the selected camera", () => {
  const result = captureStop(chapters, "one", { ...camera, zoom: 8 }, "new");
  expect(result.map((c) => c.id)).toEqual([
    "intro",
    "one",
    "new",
    "two",
    "end",
    "other",
  ]);
  expect(result[1]).toEqual(chapters[1]);
  expect(result[2]).toMatchObject({
    camera: { zoom: 8 },
    title: "",
    narrative: "",
  });
});

it("preserves legacy tour boundaries when removing an intervening chapter", () => {
  const normalized = preserveTourGroups(chapters).filter((c) => c.id !== "end");
  expect(
    chapterGroups(normalized).map((group) => group.map((c) => c.id)),
  ).toEqual([["intro"], ["one", "two"], ["other"]]);
  expect(moveStop(normalized, "two", 1)).toBe(normalized);
  expect(
    tourStops(captureStop(normalized, "two", camera, "new"), "new").map(
      (c) => c.id,
    ),
  ).toEqual(["one", "two", "new"]);
  expect(chapters[1]).not.toHaveProperty("tourId");
});
