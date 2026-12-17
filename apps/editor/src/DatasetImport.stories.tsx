import type { Meta, StoryObj } from "@storybook/react-vite";
import { DatasetFilePicker, DatasetImportProgress } from "./DatasetImport";
const meta = {
  title: "Editor/Dataset import",
  component: DatasetImportProgress,
  args: {
    filename: "Results_Wasco_19.tif",
    stage: "uploading",
    uploaded: 24_000_000,
    total: 140_000_000,
  },
} satisfies Meta<typeof DatasetImportProgress>;
export default meta;
type Story = StoryObj<typeof meta>;
export const Uploading: Story = {};
export const Preparing: Story = {
  args: {
    stage: "preparing",
    detail:
      "Your original is preserved. You can close this panel while preparation continues.",
  },
};
export const Verifying: Story = { args: { stage: "verifying" } };
export const Failed: Story = {
  args: {
    stage: "failed",
    detail: "Not enough disk space. Free space and retry preparation.",
  },
};
export const Ready: Story = {
  args: { stage: "ready", detail: "Original 140 MB → map copy 6.6 MB." },
};
export const ShapefilePreparing: Story = {
  args: { filename: "districts.zip", vector: true, stage: "preparing" },
};
export const ShapefileReady: Story = {
  args: { filename: "districts.zip", vector: true, stage: "ready" },
};
export const ShapefileIncomplete: Story = {
  args: {
    filename: "districts.zip",
    vector: true,
    stage: "failed",
    detail:
      "The shapefile is missing its .prj companion. Include .shp, .shx, .dbf and .prj files in the same folder.",
  },
};
export const FileSelection: Story = {
  render: () => <DatasetFilePicker files={[]} onChange={() => {}} />,
};

export const MultipleFiles: Story = {
  render: () => (
    <DatasetFilePicker
      files={[
        new File(["fixture"], "mortality-2019.tif"),
        new File(["fixture"], "mortality-2025.tif"),
        new File(["fixture"], "survey-points.csv"),
      ]}
      onChange={() => {}}
    />
  ),
};
