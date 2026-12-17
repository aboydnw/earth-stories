import type { Meta, StoryObj } from "@storybook/react-vite";
import { DatasetConfiguration } from "./DatasetConfiguration";
import { datasetImportSchema } from "@earth-stories/story-schema";
const item = datasetImportSchema.parse({
  version: 1,
  kind: "dataset-import",
  id: "c0e9553e-e389-4e8b-a369-81f639fb3867",
  label: "places.tsv",
  format: "tsv",
  sizeBytes: 100,
  originalFile: "original.tsv",
  inspection: { format: "tsv", columns: ["east", "north", "name"] },
});
const meta = {
  title: "Editor/Dataset configuration",
  component: DatasetConfiguration,
  args: { item, onPrepare: () => {} },
} satisfies Meta<typeof DatasetConfiguration>;
export default meta;
type Story = StoryObj<typeof meta>;
export const Coordinates: Story = {};
export const Layers: Story = {
  args: {
    item: {
      ...item,
      format: "gpkg",
      label: "districts.gpkg",
      inspection: {
        ...item.inspection!,
        layers: [
          {
            name: "Districts",
            kind: "vector",
            crs: "EPSG:4326",
            description: "Polygon",
          },
          {
            name: "Imagery",
            kind: "raster",
            crs: null,
            description: "Raster tiles",
          },
        ],
      },
    },
  },
};
export const ScientificVariables: Story = {
  args: {
    item: {
      ...item,
      format: "nc",
      label: "climate.nc",
      inspection: {
        ...item.inspection!,
        variables: [
          {
            group: "",
            name: "temperature",
            dimensions: ["time", "lat", "lon"],
            shape: [12, 180, 360],
            compatible: true,
            reason: "",
          },
          {
            group: "swath",
            name: "temperature",
            dimensions: ["along", "across"],
            shape: [100, 100],
            compatible: false,
            reason: "Curvilinear geolocation is not supported",
          },
        ],
      },
    },
  },
};
export const UntimedTrack: Story = {
  args: {
    item: {
      ...item,
      format: "gpx",
      label: "walk.gpx",
      inspection: {
        ...item.inspection!,
        timed: false,
        warnings: ["No observed timestamps; use a static map."],
      },
    },
  },
};
