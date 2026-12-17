// @vitest-environment jsdom
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { EarthStoriesProvider } from "@earth-stories/ui";
import { DatasetFilePicker, DatasetImportProgress } from "./DatasetImport";
afterEach(cleanup);
it("accepts a supported dropped dataset and explains unsupported files", () => {
  const selected = vi.fn();
  render(
    <EarthStoriesProvider>
      <DatasetFilePicker files={[]} onChange={selected} />
    </EarthStoriesProvider>,
  );
  fireEvent.drop(screen.getByTestId("dataset-drop-zone"), {
    dataTransfer: { files: [new File(["x"], "data.exe")] },
  });
  expect(screen.getByRole("alert").textContent).toMatch(/supported/);
  expect(selected).not.toHaveBeenCalled();
  const file = new File(["x"], "data.tif");
  fireEvent.drop(screen.getByTestId("dataset-drop-zone"), {
    dataTransfer: { files: [file] },
  });
  expect(selected).toHaveBeenCalledWith([file]);
});
it("shows actual transfer progress separately from preparation", () => {
  render(
    <EarthStoriesProvider>
      <DatasetImportProgress
        filename="land.tif"
        stage="uploading"
        uploaded={25}
        total={100}
      />
    </EarthStoriesProvider>,
  );
  expect(screen.getByRole("progressbar").getAttribute("value")).toBe("25");
  expect(screen.getByText(/25 B of 100 B/)).toBeTruthy();
  expect(screen.getByText("Convert to COG")).toBeTruthy();
});

it("does not promise COG conversion for a non-raster upload", () => {
  render(
    <EarthStoriesProvider>
      <DatasetImportProgress
        filename="places.geojson"
        stage="uploading"
        raster={false}
      />
    </EarthStoriesProvider>,
  );
  expect(screen.queryByText("Convert to COG")).toBeNull();
  expect(screen.queryByText("Validate COG")).toBeNull();
});

it("keeps supported files from a mixed batch and identifies each rejected file", () => {
  const selected = vi.fn();
  render(
    <EarthStoriesProvider>
      <DatasetFilePicker files={[]} onChange={selected} />
    </EarthStoriesProvider>,
  );
  const a = new File(["a"], "2019.tif");
  const b = new File(["b"], "2025.tif");
  fireEvent.drop(screen.getByTestId("dataset-drop-zone"), {
    dataTransfer: {
      files: [a, new File(["x"], "bad.exe"), b, new File([], "empty.csv")],
    },
  });
  expect(selected).toHaveBeenCalledWith([a, b]);
  expect(screen.getByRole("alert").textContent).toContain("bad.exe");
  expect(screen.getByRole("alert").textContent).toContain("empty.csv");
  expect(screen.getByLabelText(/Local dataset/)).toHaveProperty(
    "multiple",
    true,
  );
});
it("removes only the chosen file", () => {
  const selected = vi.fn();
  const a = new File(["a"], "2019.tif");
  const b = new File(["b"], "2025.tif");
  render(
    <EarthStoriesProvider>
      <DatasetFilePicker files={[a, b]} onChange={selected} />
    </EarthStoriesProvider>,
  );
  fireEvent.click(screen.getByRole("button", { name: "Remove 2019.tif" }));
  expect(selected).toHaveBeenCalledWith([b]);
});
