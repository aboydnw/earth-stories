import { ChapterInspector } from "./ChapterInspector";
import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import {
  sourcePresentationSchema,
  type ProjectChapter,
  type ProjectSource,
} from "@earth-stories/story-schema";
import { MapLayerStyleEditor } from "./MapLayerStyleEditor";
import { ChapterLayoutEditor } from "./ChapterLayoutEditor";
import { GuidedStopsEditor } from "./GuidedStopsEditor";
const source: ProjectSource = {
  id: "places",
  kind: "local-geojson",
  label: "Survey places",
  path: "data/places.geojson",
  attribution: null,
  sizeBytes: null,
  delivery: "auto",
  provenance: {
    publisher: null,
    sourceUrl: null,
    licenseName: null,
    licenseUrl: null,
    dataUpdatedAt: null,
    accessedAt: null,
    staleAfterDays: null,
    temporalCoverage: null,
    spatialCoverage: null,
    transformations: [],
  },
  presentation: sourcePresentationSchema.parse({}),
};
const chapter: Extract<ProjectChapter, { type: "map" }> = {
  id: "map",
  type: "map",
  title: "Survey map",
  narrative: "",
  sourceId: "places",
  camera: { center: [0, 0], zoom: 3, bearing: 0, pitch: 0 },
};
function Controls({ missing = false }: { missing?: boolean }) {
  const [value, setValue] = useState<ProjectChapter>(chapter);
  const [sharedSource, setSharedSource] = useState(source);
  return (
    <div style={{ maxWidth: 360, padding: 20 }}>
      <ChapterLayoutEditor chapter={value} onChange={setValue} />
      {value.type === "map" && (
        <MapLayerStyleEditor
          chapter={value}
          sources={missing ? [] : [sharedSource]}
          sourceUsage={{ places: 2 }}
          onChange={setValue}
          onEditSource={() => {}}
          onUpdateSource={setSharedSource}
        />
      )}
    </div>
  );
}
const meta = {
  title: "Editor/Manual storytelling",
  component: Controls,
} satisfies Meta<typeof Controls>;
export default meta;
export const LocalLayers: StoryObj<typeof meta> = {};
export const MissingSource: StoryObj<typeof meta> = { args: { missing: true } };
export const TourStops: StoryObj<typeof meta> = {
  render: () => {
    const [chapters, setChapters] = useState<ProjectChapter[]>([
      { ...chapter, id: "one", type: "scrolly", title: "First stop" },
      {
        ...chapter,
        id: "two",
        type: "scrolly",
        title:
          "A longer second stop title that wraps without crowding its actions",
      },
    ]);
    const [selected, setSelected] = useState("one");
    return (
      <div className="chapter-inspector" style={{ maxWidth: 360 }}>
        <GuidedStopsEditor
          chapters={chapters}
          selectedId={selected}
          camera={chapter.camera}
          onChange={setChapters}
          onSelect={setSelected}
        />
      </div>
    );
  },
};

function MapDataControls({ missing = false }: { missing?: boolean }) {
  const [value, setValue] = useState(
    missing ? { ...chapter, sourceId: "missing-map" } : chapter,
  );
  const [destination, setDestination] = useState<string | null>(null);
  return (
    <div className="author-panel" style={{ width: 360, display: "block" }}>
      <ChapterInspector
        currentCamera={null}
        chapter={value}
        sources={missing ? [] : [source]}
        sourceUsage={{ places: 2 }}
        onUpdateChapter={(next) => setValue(next as typeof chapter)}
        onEditSource={() => setDestination("Shared source settings")}
        onAddData={(mode) =>
          setDestination(
            mode === "overlay"
              ? "Data library: add overlay to Survey map"
              : "Data library: choose data for Survey map",
          )
        }
      />
      {destination && <p role="status">{destination}</p>}
    </div>
  );
}
export const MapDataAndProjection: StoryObj<typeof meta> = {
  render: () => <MapDataControls />,
};
export const EmptyMapData: StoryObj<typeof meta> = {
  render: () => <MapDataControls missing />,
};
