import { expect, it } from "vitest";
import type {
  ProjectChapter,
  ProjectSource,
} from "@earth-stories/story-schema";
import { assignChapterSource } from "./chapterDataTarget";
const chapter = {
  id: "map",
  type: "map",
  title: "My map",
  narrative: "Keep this",
  sourceId: "base",
  overlaySourceIds: [],
  camera: { center: [0, 0], zoom: 3, pitch: 0, bearing: 0 },
} as ProjectChapter;
const source = { id: "roads", kind: "local-geojson" } as ProjectSource;
it("adds imported data to the requested overlay without creating or replacing a chapter", () => {
  const result = assignChapterSource([chapter], source, {
    chapterId: "map",
    mode: "overlay",
  });
  expect(result).toEqual([{ ...chapter, overlaySourceIds: ["roads"] }]);
  expect(
    assignChapterSource(result, source, { chapterId: "map", mode: "overlay" }),
  ).toEqual(result);
});
it("fills a chapter's missing source and preserves authored content", () => {
  expect(
    assignChapterSource([chapter], source, {
      chapterId: "map",
      mode: "primary",
    }),
  ).toEqual([{ ...chapter, sourceId: "roads" }]);
});
it("does not attach an incompatible upload or redirect a deleted target", () => {
  expect(
    assignChapterSource(
      [chapter],
      { ...source, kind: "image" } as ProjectSource,
      { chapterId: "map", mode: "overlay" },
    ),
  ).toEqual([chapter]);
  expect(
    assignChapterSource([chapter], source, {
      chapterId: "deleted",
      mode: "primary",
    }),
  ).toEqual([chapter]);
});
