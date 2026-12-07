import { it, expect } from "vitest";
import { overviewCaptureSamples } from "./artwork-review-renderer.js";
import { makeArtworkProject } from "../../../../packages/story-schema/src/test-fixtures/artwork.js";
import { splitContentPassage } from "@earth-stories/story-schema";
it("captures each composed passage boundary and includes ordinary chapters in a whole-story design review", () => {
  const p = splitContentPassage(
    makeArtworkProject(),
    "opening:text",
    5,
    "second",
  );
  p.chapters.push({
    id: "closing",
    type: "prose",
    title: "Closing",
    narrative: "Ordinary content.",
  });
  p.presentation = {
    version: 1,
    sections: [
      {
        id: "shared",
        name: "Shared",
        sceneId: p.artworkScenes[0]!.id,
        layout: "overlay",
        transition: "fade",
        mobileLayout: "stacked",
        steps: [
          {
            id: "first",
            contentIds: ["opening:text"],
            sceneProgress: 0,
            mediaPlacement: "inline",
          },
          {
            id: "later",
            contentIds: ["second", "opening:media"],
            sceneProgress: 1,
            mediaPlacement: "inline",
          },
        ],
      },
    ],
  };
  const result = overviewCaptureSamples(p, [
    { kind: "section", id: "shared" },
    { kind: "design", id: "story" },
  ]);
  expect(result.map((s) => s.contentId)).toEqual([
    "opening:text",
    "second",
    "closing:text",
  ]);
});
