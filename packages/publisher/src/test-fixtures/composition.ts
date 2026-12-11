import {
  parseStoryProject,
  splitContentPassage,
} from "@earth-stories/story-schema";
import { makeArtworkProject } from "../../../story-schema/src/test-fixtures/artwork.js";
export function composedFixture() {
  const p = makeArtworkProject();
  p.visualSequences = [];
  p.chapters[0]!.narrative = "The glacier retreated.\n\nHere is the evidence.";
  p.sources.push({
    id: "measurements",
    kind: "csv",
    label: "Measurements",
    path: "assets/values.csv",
    attribution: "Test survey",
    sizeBytes: null,
    delivery: "included",
    provenance: p.sources[0]!.provenance,
  });
  const withChart = parseStoryProject({
    ...p,
    chapters: [
      ...p.chapters,
      {
        id: "facts",
        type: "chart",
        title: "Measured retreat",
        narrative: "Recorded values.",
        sourceId: "measurements",
        chartType: "line",
        xColumn: "year",
        yColumn: "value",
      },
    ],
  });
  const result = splitContentPassage(
    withChart,
    "opening:text",
    23,
    "evidence-intro",
  );
  result.presentation = {
    version: 1,
    design: {
      font: "serif",
      density: "spacious",
      surface: "paper",
      panel: "soft",
      textWidth: 58,
    },
    sections: [
      {
        id: "fjord",
        name: "Fjord retreat",
        layout: "overlay",
        sceneId: "legacy-sequence-0",
        transition: "fade",
        mobileLayout: "stacked",
        steps: [
          {
            id: "early",
            contentIds: ["opening:text"],
            sceneProgress: 0,
            mediaPlacement: "inline",
          },
          {
            id: "later",
            contentIds: ["evidence-intro", "opening:media"],
            sceneProgress: 0.5,
            mediaPlacement: "inline",
          },
          {
            id: "evidence",
            contentIds: ["facts:text", "facts:media"],
            sceneProgress: 1,
            mediaPlacement: "stage",
          },
        ],
      },
    ],
  };
  return result;
}
