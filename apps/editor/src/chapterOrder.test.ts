import { describe, expect, it } from "vitest";
import type { ProjectChapter } from "@earth-stories/story-schema";
import { reorderChapters } from "./chapterOrder";

const chapters = ["a", "b", "c"].map(
  (id) => ({ id, type: "prose", title: id, narrative: "" }) as ProjectChapter,
);

describe("reorderChapters", () => {
  it("supports repeated moves in either direction", () => {
    const once = reorderChapters(chapters, "a", 1);
    const twice = reorderChapters(once, "a", 1);
    expect(twice.map(({ id }) => id)).toEqual(["b", "c", "a"]);
    expect(reorderChapters(twice, "a", -1).map(({ id }) => id)).toEqual([
      "b",
      "a",
      "c",
    ]);
  });

  it("is unchanged at a boundary or for a missing chapter", () => {
    expect(reorderChapters(chapters, "a", -1)).toBe(chapters);
    expect(reorderChapters(chapters, "missing", 1)).toBe(chapters);
  });
});

it("moves an entire tour without merging neighboring tours", () => {
  const stop = (id: string) =>
    ({
      id,
      type: "scrolly",
      title: id,
      narrative: "",
      sourceId: "data",
      camera: { center: [0, 0], zoom: 2, bearing: 0, pitch: 0 },
    }) as ProjectChapter;
  const result = reorderChapters(
    [stop("one"), stop("two"), chapters[0]!, stop("other")],
    "two",
    1,
  );
  expect(result.map((c) => c.id)).toEqual(["a", "one", "two", "other"]);
  expect(result[1]).toMatchObject({ tourId: "one" });
  expect(result[2]).toMatchObject({ tourId: "one" });
  expect(result[3]).toMatchObject({ tourId: "other" });
});
