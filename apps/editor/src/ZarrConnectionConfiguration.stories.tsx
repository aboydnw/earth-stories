import type { Meta, StoryObj } from "@storybook/react-vite";
import { ZarrConnectionConfiguration } from "./ZarrConnectionConfiguration";
const meta = {
  title: "Editor/Zarr connection configuration",
  component: ZarrConnectionConfiguration,
  args: { discovery: null, onChange: () => {} },
} satisfies Meta<typeof ZarrConnectionConfiguration>;
export default meta;
type Story = StoryObj<typeof meta>;
export const AwaitingInspection: Story = {};
export const GeographicArray: Story = {
  args: {
    discovery: {
      url: "https://example.com/climate.zarr",
      kind: "zarr",
      reachable: true,
      cors: true,
      byteRanges: false,
      issues: [],
      contentType: null,
      sizeBytes: null,
      details: {
        variables: [
          {
            name: "temperature",
            dimensions: ["y", "x"],
            shape: [180, 360],
            attributes: {
              "proj:code": "EPSG:4326",
              "spatial:dimensions": ["y", "x"],
              "spatial:transform": [1, 0, -180, 0, -1, 90],
            },
          },
        ],
      },
    },
  },
};
