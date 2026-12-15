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
      <DatasetFilePicker file={null} onChange={selected} />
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
  expect(selected).toHaveBeenCalledWith(file);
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
  expect(screen.getByText("Prepare map")).toBeTruthy();
});
