// @vitest-environment jsdom
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { EarthStoriesProvider } from "@earth-stories/ui";
import { DatasetConfiguration } from "./DatasetConfiguration";
import { datasetImportSchema } from "@earth-stories/story-schema";
afterEach(cleanup);
it("lets the author choose coordinates instead of accepting guesses", () => {
  const onPrepare = vi.fn();
  const item = datasetImportSchema.parse({
    version: 1,
    kind: "dataset-import",
    id: "c0e9553e-e389-4e8b-a369-81f639fb3867",
    label: "points.tsv",
    format: "tsv",
    sizeBytes: 50,
    originalFile: "original.tsv",
    inspection: { format: "tsv", columns: ["east", "north"] },
  });
  render(
    <EarthStoriesProvider>
      <DatasetConfiguration item={item} onPrepare={onPrepare} />
    </EarthStoriesProvider>,
  );
  fireEvent.change(screen.getByLabelText("X / longitude column"), {
    target: { value: "east" },
  });
  fireEvent.change(screen.getByLabelText("Y / latitude column"), {
    target: { value: "north" },
  });
  fireEvent.change(screen.getByLabelText("Source CRS"), {
    target: { value: "EPSG:3857" },
  });
  fireEvent.click(
    screen.getByRole("button", { name: "Prepare selected data" }),
  );
  expect(onPrepare).toHaveBeenCalledWith({
    kind: "table",
    geometry: {
      mode: "xy",
      xColumn: "east",
      yColumn: "north",
      crs: "EPSG:3857",
    },
  });
});
it("restores saved geometry choices after reopening a pending import", () => {
  const item = datasetImportSchema.parse({
    version: 1,
    kind: "dataset-import",
    id: "c0e9553e-e389-4e8b-a369-81f639fb3867",
    label: "points.tsv",
    format: "tsv",
    sizeBytes: 50,
    originalFile: "original.tsv",
    inspection: { format: "tsv", columns: ["east", "north"] },
    options: {
      kind: "table",
      geometry: {
        mode: "xy",
        xColumn: "east",
        yColumn: "north",
        crs: "EPSG:3857",
      },
    },
  });
  const onPrepare = vi.fn();
  render(
    <EarthStoriesProvider>
      <DatasetConfiguration item={item} onPrepare={onPrepare} />
    </EarthStoriesProvider>,
  );
  expect((screen.getByLabelText("Source CRS") as HTMLInputElement).value).toBe(
    "EPSG:3857",
  );
  fireEvent.click(
    screen.getByRole("button", { name: "Prepare selected data" }),
  );
  expect(onPrepare).toHaveBeenCalledWith(item.options);
});
