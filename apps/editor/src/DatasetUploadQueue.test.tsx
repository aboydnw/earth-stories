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
import { DatasetUploadQueue } from "./DatasetUploadQueue";
const upload = vi.hoisted(() => vi.fn());
vi.mock("./api", () => ({ uploadWorkspaceData: upload }));
vi.mock("./WorkspaceImport", () => ({ WorkspaceImport: () => null }));
vi.mock("./WorkspaceRasterPreparation", () => ({
  WorkspaceRasterPreparation: () => null,
}));
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});
it("copies files serially, continues after a failure and retries only that file", async () => {
  let release!: (value: unknown) => void;
  upload
    .mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          release = resolve;
        }),
    )
    .mockRejectedValueOnce(new Error("Disk temporarily unavailable"))
    .mockResolvedValueOnce({ id: "c", kind: "local-geojson" })
    .mockResolvedValueOnce({ id: "b", kind: "local-geojson" });
  const ready = vi.fn();
  const complete = vi.fn();
  render(
    <EarthStoriesProvider>
      <DatasetUploadQueue onPrepared={ready} onComplete={complete} />
    </EarthStoriesProvider>,
  );
  fireEvent.change(screen.getByLabelText(/Local datasets/), {
    target: {
      files: ["a.geojson", "b.geojson", "c.geojson"].map(
        (name) => new File(["{}"], name),
      ),
    },
  });
  fireEvent.click(screen.getByRole("button", { name: "Add datasets" }));
  await waitFor(() => expect(upload).toHaveBeenCalledTimes(1));
  release({ id: "a", kind: "local-geojson" });
  await waitFor(() => expect(ready).toHaveBeenCalledTimes(2));
  expect(ready.mock.calls.map(([source]) => source.id)).toEqual(["a", "c"]);
  expect(screen.getByRole("alert").textContent).toContain(
    "Disk temporarily unavailable",
  );
  expect(complete).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Retry b.geojson" }));
  await waitFor(() => expect(ready).toHaveBeenCalledTimes(3));
  await waitFor(() => expect(complete).toHaveBeenCalledTimes(1));
  expect(upload.mock.calls.map(([file]) => file.name)).toEqual([
    "a.geojson",
    "b.geojson",
    "c.geojson",
    "b.geojson",
  ]);
});
it("cancels a queued file without copying it and aborts the active copy on unmount", async () => {
  let signal: AbortSignal | undefined;
  upload.mockImplementation((_file, _progress, value) => {
    signal = value;
    return new Promise(() => {});
  });
  const view = render(
    <EarthStoriesProvider>
      <DatasetUploadQueue onPrepared={vi.fn()} />
    </EarthStoriesProvider>,
  );
  fireEvent.change(screen.getByLabelText(/Local datasets/), {
    target: {
      files: ["a.tif", "b.tif"].map((name) => new File(["x"], name)),
    },
  });
  fireEvent.click(screen.getByRole("button", { name: "Add datasets" }));
  await waitFor(() => expect(upload).toHaveBeenCalledTimes(1));
  fireEvent.click(screen.getByRole("button", { name: "Cancel b.tif" }));
  expect(upload).toHaveBeenCalledTimes(1);
  view.unmount();
  expect(signal?.aborted).toBe(true);
});

it("continues after cancelling a copy and never attaches its late result", async () => {
  upload
    .mockImplementationOnce(
      (_file, _progress, signal: AbortSignal) =>
        new Promise((_resolve, reject) =>
          signal.addEventListener("abort", () =>
            reject(new DOMException("Aborted", "AbortError")),
          ),
        ),
    )
    .mockResolvedValueOnce({ id: "second", kind: "local-geojson" });
  const ready = vi.fn();
  render(
    <EarthStoriesProvider>
      <DatasetUploadQueue onPrepared={ready} />
    </EarthStoriesProvider>,
  );
  fireEvent.change(screen.getByLabelText(/Local datasets/), {
    target: {
      files: [
        new File(["{}"], "first.geojson"),
        new File(["{}"], "second.geojson"),
      ],
    },
  });
  fireEvent.click(screen.getByRole("button", { name: "Add datasets" }));
  await waitFor(() => expect(upload).toHaveBeenCalledTimes(1));
  fireEvent.click(screen.getByRole("button", { name: "Cancel first.geojson" }));
  await waitFor(() => expect(ready).toHaveBeenCalledTimes(1));
  expect(ready.mock.calls[0][0].id).toBe("second");
  expect(
    screen.getByRole("button", { name: "Retry first.geojson" }),
  ).toBeTruthy();
});

it("retries attachment without uploading an already prepared file again", async () => {
  upload.mockResolvedValue({ id: "source", kind: "local-geojson" });
  const ready = vi
    .fn()
    .mockRejectedValueOnce(new Error("Target unavailable"))
    .mockResolvedValueOnce(undefined);
  render(
    <EarthStoriesProvider>
      <DatasetUploadQueue onPrepared={ready} />
    </EarthStoriesProvider>,
  );
  fireEvent.change(screen.getByLabelText(/Local datasets/), {
    target: { files: [new File(["{}"], "points.geojson")] },
  });
  fireEvent.click(screen.getByRole("button", { name: "Add dataset" }));
  await screen.findByRole("alert");
  fireEvent.click(screen.getByRole("button", { name: "Retry points.geojson" }));
  await screen.findByText(/1 of 1 datasets ready/);
  expect(upload).toHaveBeenCalledTimes(1);
  expect(ready).toHaveBeenCalledTimes(2);
});

it("does not dismiss newly selected files when the current batch finishes", async () => {
  let release!: (value: unknown) => void;
  upload
    .mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          release = resolve;
        }),
    )
    .mockResolvedValueOnce({ id: "second", kind: "local-geojson" });
  const complete = vi.fn();
  render(
    <EarthStoriesProvider>
      <DatasetUploadQueue onPrepared={vi.fn()} onComplete={complete} />
    </EarthStoriesProvider>,
  );
  const select = (name: string) =>
    fireEvent.change(screen.getByLabelText(/Local datasets/), {
      target: { files: [new File(["{}"], name)] },
    });
  select("first.geojson");
  fireEvent.click(screen.getByRole("button", { name: "Add dataset" }));
  await waitFor(() => expect(upload).toHaveBeenCalledTimes(1));
  select("second.geojson");
  release({ id: "first", kind: "local-geojson" });
  await screen.findByText(/1 of 1 datasets ready/);
  expect(complete).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Add dataset" }));
  await waitFor(() => expect(complete).toHaveBeenCalledTimes(1));
});
