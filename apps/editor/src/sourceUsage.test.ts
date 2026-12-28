import { expect, it } from "vitest";
import { sceneSchema, createArtworkScene } from "@earth-stories/story-schema";
import { sourceChapterIds } from "./sourceUsage";
it("protects images used only in sequences or companion art and counts each chapter once", () => {
  const scene = sceneSchema.parse({
    width: 800,
    height: 600,
    layers: [{ id: "ice", kind: "image", sourceId: "art", alt: "Ice" }],
  });
  expect(
    sourceChapterIds(
      {
        artworkScenes: [createArtworkScene(scene, "ice-scene", "Ice")],
        chapters: [
          {
            id: "a",
            type: "illustrated",
            title: "A",
            narrative: "",
            alt: "Ice",
            caption: "",
            sceneId: "ice-scene",
          },
          { id: "b", type: "prose", title: "B", narrative: "" },
          { id: "c", type: "prose", title: "C", narrative: "" },
        ],
        visualSequences: [
          {
            id: "sequence",
            alt: "Ice",
            caption: "",
            sceneId: "ice-scene",
            steps: [
              { chapterId: "a", start: 0, end: 0.5 },
              { chapterId: "b", start: 0.5, end: 1 },
            ],
          },
        ],
        visualAccents: [
          {
            id: "accent",
            chapterId: "c",
            placement: "trailing",
            alt: "Ice",
            sceneId: "ice-scene",
          },
        ],
      },
      "art",
    ),
  ).toEqual(["a", "b", "c"]);
});

it("counts a raster used only as a noninitial timeline frame", () => {
  expect(
    sourceChapterIds(
      {
        artworkScenes: [],
        chapters: [
          {
            id: "annual",
            type: "map",
            title: "Annual",
            narrative: "",
            sourceId: "first",
            camera: { center: [0, 0], zoom: 2, bearing: 0, pitch: 0 },
            rasterTimeline: {
              initialFrameId: "a",
              frames: [
                { id: "a", sourceId: "first", label: "2019" },
                { id: "b", sourceId: "later", label: "2025" },
              ],
            },
          },
        ],
      },
      "later",
    ),
  ).toEqual(["annual"]);
});
