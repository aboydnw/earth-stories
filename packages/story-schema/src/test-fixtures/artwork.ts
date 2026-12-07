import { parseStoryProject } from "../project.js";

export const legacyArtworkProject = () => ({
  schema: "earth-stories/project/v3",
  id: "story-artwork",
  metadata: {
    title: "Fjord",
    description: "Synthetic illustration test",
    author: null,
    created: "2026-12-04T00:00:00.000Z",
    updated: "2026-12-04T00:00:00.000Z",
  },
  basemap: {
    id: "neutral",
    label: "Neutral",
    styleUrl: "https://example.com/style.json",
    attribution: null,
  },
  sources: [
    {
      id: "original",
      kind: "image",
      label: "Original illustration",
      path: "assets/swatch.png",
      delivery: "included",
    },
  ],
  chapters: [
    {
      id: "opening",
      type: "illustrated",
      title: "At the ice",
      narrative: "The original narrative.",
      alt: "Old line drawing",
      caption: "",
      scene: {
        width: 1000,
        height: 600,
        layers: [
          { id: "old-shape", kind: "path", pathData: "M 0 0 L 1 0 L 1 1 Z" },
        ],
      },
    },
  ],
  visualSequences: [
    {
      id: "fjord-sequence",
      alt: "Supplied fjord",
      caption: "",
      steps: [{ chapterId: "opening", start: 0, end: 1 }],
      scene: {
        width: 1000,
        height: 600,
        layers: [
          {
            id: "original-image",
            kind: "image",
            sourceId: "original",
            alt: "Fjord",
          },
        ],
      },
    },
  ],
});
export const makeArtworkProject = () =>
  parseStoryProject(legacyArtworkProject());
