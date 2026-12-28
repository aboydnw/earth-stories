import type { Meta, StoryObj } from "@storybook/react-vite";
import {
  publicationAssetSchema,
  publicationChapterSchema,
  sourcePresentationSchema,
} from "@earth-stories/story-schema";
import { ScrollytellingBlock } from "../../../packages/viewer/src/ScrollytellingBlock";
import "../../../packages/viewer/src/viewer.css";

const jsonUrl = (value: unknown) =>
  `data:application/json,${encodeURIComponent(JSON.stringify(value))}`;
const assets = new Map(
  ["region", "detail"].map((id, index) => [
    id,
    publicationAssetSchema.parse({
      id,
      label: index ? "Detail dataset" : "Regional dataset",
      kind: "geojson",
      delivery: "included",
      href: jsonUrl({
        type: "FeatureCollection",
        features: [
          {
            type: "Feature",
            properties: {},
            geometry: {
              type: "Polygon",
              coordinates: [
                [
                  [-122, 46],
                  [-120, 46],
                  [-120, 48],
                  [-122, 48],
                  [-122, 46],
                ],
              ],
            },
          },
        ],
      }),
      attribution: null,
      sizeBytes: null,
      tileType: null,
      presentation: sourcePresentationSchema.parse({
        color: index ? "#246b59" : "#cf3f02",
      }),
      zarr: null,
      trajectory: null,
      copc: null,
    }),
  ]),
);
const chapters = ["Overview", "Closer view", "Different dataset"].map(
  (title, index) => {
    const chapter = publicationChapterSchema.parse({
      id: `stop-${index}`,
      type: "scrolly",
      title,
      narrative:
        index === 2
          ? "The flight finishes before the new dataset fades in."
          : "Scroll to the next stop to continue the flight.",
      assetId: index === 2 ? "detail" : "region",
      overlayAssetIds: [],
      overlayPosition: "left",
      transition: "fly-to",
      camera: { center: [-121, 47], zoom: 4 + index, bearing: 0, pitch: 0 },
    });
    if (chapter.type !== "scrolly") throw new Error("Invalid tour fixture");
    return chapter;
  },
);
export function TourTransitionFixture() {
  return (
    <div className="story-publication">
      <ScrollytellingBlock
        chapters={chapters}
        startIndex={0}
        assets={assets}
        basemapStyle={jsonUrl({
          version: 8,
          sources: {},
          layers: [
            {
              id: "background",
              type: "background",
              paint: { "background-color": "#eef0ed" },
            },
          ],
        })}
        runtimePolicy={{
          offline: false,
          runtimeAssets: [],
          projectionDefinitions: [],
          dependencies: [],
        }}
      />
    </div>
  );
}
const meta = {
  title: "Reader/Guided tour transitions",
  component: TourTransitionFixture,
  parameters: { layout: "fullscreen" },
} satisfies Meta<typeof TourTransitionFixture>;
export default meta;
export const DatasetChange: StoryObj<typeof meta> = {};
