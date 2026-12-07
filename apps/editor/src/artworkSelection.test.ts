import { expect, it } from "vitest";
import { makeArtworkProject } from "../../../packages/story-schema/src/test-fixtures/artwork.js";
import { repairArtworkSelection } from "./artworkSelection";
it("defaults to the enclosing scene and preserves selected IDs", () => {
  const p = makeArtworkProject();
  const selected = repairArtworkSelection(p, "opening", null)!;
  expect(selected.target).toEqual({ kind: "sequence", id: "fjord-sequence" });
  selected.layerIds = ["original-image"];
  p.artworkScenes.reverse();
  expect(repairArtworkSelection(p, "opening", selected)).toEqual(selected);
  p.visualSequences = [];
  expect(repairArtworkSelection(p, "opening", selected)?.target).toEqual({
    kind: "chapter",
    id: "opening",
  });
});
it("bounds preview progress to the selected narrative step", () => {
  const p = makeArtworkProject();
  p.chapters.push({
    id: "next",
    type: "prose",
    title: "Next",
    narrative: "Next",
  });
  p.visualSequences![0]!.steps = [
    { chapterId: "opening", start: 0, end: 0.4 },
    { chapterId: "next", start: 0.4, end: 1 },
  ];
  const selected = repairArtworkSelection(p, "opening", null)!;
  expect(selected.progress).toBe(0.4);
  selected.progress = 0.1;
  expect(repairArtworkSelection(p, "next", selected)?.progress).toBe(0.4);
});
