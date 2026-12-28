import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import {
  sourcePresentationSchema,
  defaultSourceProvenance,
  type ProjectSource,
  type ProjectChapter,
} from "@earth-stories/story-schema";
import { RasterTimelineEditor } from "./RasterTimelineEditor";
import { ScientificEvidenceFields } from "./ScientificEvidenceFields";
import { CategoryFields } from "./CategoryFields";
const sources: ProjectSource[] = ["2019", "2025"].map((id) => ({
  id,
  label: `Example ${id}`,
  kind: "cog",
  locator: `data/${id}.tif`,
  delivery: "included",
  attribution: null,
  sizeBytes: 100,
  provenance: defaultSourceProvenance,
  presentation: sourcePresentationSchema.parse({
    rasterMode: "categorical",
    categoryColors: { "0": "#008000", "1": "#ff8000" },
    categoryLabels: { "0": "Not flagged", "1": "Candidate" },
  }),
}));
function Example() {
  const [chapter, setChapter] = useState<
    Extract<ProjectChapter, { type: "map" | "scrolly" }>
  >({
    id: "map",
    type: "map",
    title: "Example",
    narrative: "",
    sourceId: "2019",
    camera: { center: [0, 0], zoom: 2, bearing: 0, pitch: 0 },
    rasterTimeline: {
      frames: [
        { id: "a", sourceId: "2019", label: "2019" },
        { id: "b", sourceId: "2025", label: "2025" },
      ],
      initialFrameId: "a",
      comparison: { leftFrameId: "a", rightFrameId: "b", position: 0.5 },
    },
  });
  const [presentation, setPresentation] = useState(sources[0]!.presentation!);
  return (
    <div style={{ maxWidth: 460 }}>
      <CategoryFields
        raster
        value={presentation}
        onChange={(patch) => setPresentation({ ...presentation, ...patch })}
      />
      <RasterTimelineEditor
        chapter={chapter}
        sources={sources}
        onChange={setChapter}
      />
      <ScientificEvidenceFields
        value={{
          trainingCount: 0,
          limitations: "Synthetic fixture; no scientific claim.",
        }}
        onChange={() => {}}
      />
    </div>
  );
}
const meta = {
  title: "Editor/Scientific rasters",
  component: Example,
} satisfies Meta<typeof Example>;
export default meta;
type Story = StoryObj<typeof meta>;
export const ClassesTimelineAndEvidence: Story = {};
export const Narrow: Story = {
  globals: { viewport: { value: "mobile1", isRotated: false } },
};
