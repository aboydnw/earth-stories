// @vitest-environment jsdom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { EarthStoriesProvider } from "@earth-stories/ui";
import { StoryDatasetImport } from "./StoryDatasetImport";
const upload = vi.hoisted(() => vi.fn());
vi.mock("./api", () => ({ uploadWorkspaceData: upload }));
vi.mock("./WorkspaceImport", () => ({
  WorkspaceImport: ({
    onPrepared,
  }: {
    onPrepared: (value: unknown) => void;
  }) => (
    <button onClick={() => onPrepared({ id: "prepared", kind: "pmtiles" })}>
      Finish configuration
    </button>
  ),
}));
vi.mock("./WorkspaceRasterPreparation", () => ({
  WorkspaceRasterPreparation: ({
    source,
    onPrepared,
  }: {
    onPrepared: (value: unknown) => void;
    source: { kind: string };
  }) => (
    <button onClick={() => onPrepared({ id: "prepared", kind: source.kind })}>
      Finish conversion
    </button>
  ),
}));
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});
function setup() {
  const prepared = vi.fn();
  render(
    <EarthStoriesProvider>
      <StoryDatasetImport onPrepared={prepared} />
    </EarthStoriesProvider>,
  );
  return prepared;
}
function select(name: string) {
  fireEvent.change(screen.getByLabelText(/Local dataset/), {
    target: { files: [new File(["data"], name)] },
  });
  fireEvent.click(screen.getByRole("button", { name: "Add dataset" }));
}
it("uses shared inspection and configuration before attaching a container file", async () => {
  upload.mockResolvedValue({ id: "raw", kind: "dataset-import" });
  const done = setup();
  select("layers.gpkg");
  const finish = await screen.findByRole("button", {
    name: "Finish configuration",
  });
  expect(done).not.toHaveBeenCalled();
  fireEvent.click(finish);
  expect(done).toHaveBeenCalledWith({ id: "prepared", kind: "pmtiles" });
});
it.each(["raster.tif", "boundaries.zip"])(
  "automatically prepares %s before attaching the ready source",
  async (filename) => {
    upload.mockResolvedValue({
      id: "raw",
      kind: filename.endsWith(".zip") ? "pmtiles" : "cog",
      locator: `workspace-data/raw/${filename}`,
    });
    const done = setup();
    select(filename);
    const finish = await screen.findByRole("button", {
      name: "Finish conversion",
    });
    expect(done).not.toHaveBeenCalled();
    fireEvent.click(finish);
    expect(done).toHaveBeenCalledWith({
      id: "prepared",
      kind: filename.endsWith(".zip") ? "pmtiles" : "cog",
    });
  },
);
it("keeps failed uploads retryable and never attaches them", async () => {
  upload
    .mockRejectedValueOnce(Error("Copy failed"))
    .mockResolvedValueOnce({ id: "ready", kind: "local-geojson" });
  const done = setup();
  select("points.geojson");
  expect((await screen.findByRole("alert")).textContent).toContain(
    "Copy failed",
  );
  expect(done).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Add dataset" }));
  await waitFor(() =>
    expect(done).toHaveBeenCalledWith({ id: "ready", kind: "local-geojson" }),
  );
});

it("aborts an upload when its story target is closed", async () => {
  let signal: AbortSignal | undefined;
  upload.mockImplementation((_file, _progress, value) => {
    signal = value;
    return new Promise(() => {});
  });
  const view = render(
    <EarthStoriesProvider>
      <StoryDatasetImport onPrepared={vi.fn()} />
    </EarthStoriesProvider>,
  );
  select("points.geojson");
  expect(signal?.aborted).toBe(false);
  view.unmount();
  expect(signal?.aborted).toBe(true);
});

it("does not attach a table-only CSV to a map", async () => {
  upload.mockResolvedValue({ id: "table", kind: "csv" });
  const done = setup();
  select("table.csv");
  expect((await screen.findByRole("alert")).textContent).toContain(
    "cannot be used as a map layer",
  );
  expect(done).not.toHaveBeenCalled();
});
