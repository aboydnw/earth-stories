// @vitest-environment jsdom
import { useState } from "react";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
  waitFor,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import {
  projectSourceSchema,
  storyProjectSchema,
} from "@earth-stories/story-schema";
import { EarthStoriesProvider } from "@earth-stories/ui";
import { DataWorkspace } from "./DataWorkspace";
import {
  createUploadBatch,
  cancelUploadBatch,
  finishUploadBatch,
  startWorkspaceRasterPreparation,
  getConversionJob,
  deleteWorkspaceData,
  listWorkspaceData,
  uploadWorkspaceData,
  updateWorkspaceData,
  openProject,
  type ProjectSummary,
} from "./api";
vi.mock("./api", () => ({
  createUploadBatch: vi.fn(),
  cancelUploadBatch: vi.fn(),
  finishUploadBatch: vi.fn(),
  startWorkspaceRasterPreparation: vi.fn(),
  getConversionJob: vi.fn(),
  actOnConversionJob: vi.fn(),
  deleteWorkspaceData: vi.fn(),
  listWorkspaceData: vi.fn(),
  uploadWorkspaceData: vi.fn(),
  updateWorkspaceData: vi.fn(),
  saveProject: vi.fn(),
  openProject: vi.fn(),
  discoverSource: vi.fn(),
  connectWorkspaceData: vi.fn(),
}));
vi.mock("@earth-stories/viewer/map", () => ({
  MapChapter: () => <div>Dataset preview</div>,
}));
beforeEach(() => {
  vi.mocked(createUploadBatch).mockResolvedValue({ id: "upload-session" });
  vi.mocked(finishUploadBatch).mockResolvedValue({});
  // jsdom has no layout observer; actual popup geometry is verified in Chromium.
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
});
afterEach(() => {
  cleanup();
  vi.resetAllMocks();
  vi.unstubAllGlobals();
});
const source = projectSourceSchema.parse({
  id: "12345678-1234-1234-1234-123456789012",
  label: "places.geojson",
  kind: "local-geojson",
  path: "workspace-data/12345678-1234-1234-1234-123456789012/data.geojson",
  delivery: "included",
});
const project = storyProjectSchema.parse(
  JSON.parse(
    readFileSync(
      join(process.cwd(), "fixtures/field-notes/story.json"),
      "utf8",
    ),
  ),
);
const summary: ProjectSummary = {
  id: project.id,
  title: project.metadata.title,
  description: "",
  updated: project.metadata.updated,
  chapterCount: 0,
  isExample: false,
};
function Harness({ projects }: { projects: ProjectSummary[] }) {
  const [selected, setSelected] = useState<string | null>(null);
  return (
    <EarthStoriesProvider>
      <DataWorkspace
        projects={projects}
        examples={null}
        selectedDatasetId={selected}
        onDatasetChange={setSelected}
        onOpenStory={vi.fn()}
      />
    </EarthStoriesProvider>
  );
}
it("uploads without a story and edits dataset details with cancel and recoverable errors", async () => {
  vi.mocked(listWorkspaceData).mockResolvedValue({
    sources: [],
    invalidEntries: [],
  });
  vi.mocked(uploadWorkspaceData).mockResolvedValue(source);
  vi.mocked(openProject).mockResolvedValue({ ...project, sources: [] });
  vi.mocked(updateWorkspaceData)
    .mockRejectedValueOnce(new Error("Save unavailable"))
    .mockImplementationOnce(async (next) => next);
  const view = render(<Harness projects={[]} />);
  await userEvent.click(screen.getAllByRole("button", { name: "Add data" })[0]);
  const dialog = screen.getByRole("dialog");
  expect(within(dialog).queryByLabelText(/story/i)).toBeNull();
  const file = new File(
    ['{"type":"FeatureCollection","features":[]}'],
    "places.geojson",
    { type: "application/geo+json" },
  );
  await userEvent.upload(within(dialog).getByLabelText(/Local dataset/), file);
  const submit = within(dialog).getByRole("button", { name: "Add data" });
  expect(submit).toHaveProperty("disabled", false);
  expect(submit.closest(".workspace-data-form__submit")).toBeTruthy();
  expect(within(dialog).queryByRole("button", { name: "Close" })).toBeNull();
  await userEvent.click(submit);
  expect(
    await screen.findByText(/was added to the shared workspace library/),
  ).toBeTruthy();
  expect(uploadWorkspaceData).toHaveBeenCalledWith(
    file,
    expect.any(Function),
    expect.any(AbortSignal),
    "upload-session",
  );
  expect(updateWorkspaceData).not.toHaveBeenCalled();
  // Upload completion and the dialog exit animation settle asynchronously.
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull(), {
    timeout: 5000,
  });
  view.rerender(<Harness projects={[summary]} />);
  await userEvent.click(
    await screen.findByRole("button", {
      name: /places.geojson, local-geojson/,
    }),
  );
  expect(screen.queryByRole("button", { name: "Add to story" })).toBeNull();
  await userEvent.click(screen.getByRole("button", { name: "Edit details" }));
  fireEvent.change(screen.getByLabelText("Source label"), {
    target: { value: "Discarded" },
  });
  await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
  expect(updateWorkspaceData).not.toHaveBeenCalled();
  await userEvent.click(screen.getByRole("button", { name: "Edit details" }));
  expect(screen.getByLabelText("Source label")).toHaveProperty(
    "value",
    source.label,
  );
  fireEvent.change(screen.getByLabelText("Source label"), {
    target: { value: "Places" },
  });
  await userEvent.click(screen.getByRole("button", { name: "Save changes" }));
  expect(await screen.findByRole("alert")).toHaveProperty(
    "textContent",
    "Save unavailable",
  );
  await userEvent.click(screen.getByRole("button", { name: "Save changes" }));
  expect(await screen.findByRole("heading", { name: "Places" })).toBeTruthy();
  expect(updateWorkspaceData).toHaveBeenLastCalledWith({
    ...source,
    label: "Places",
  });
});
it("shows an unreadable entry without hiding usable shared data", async () => {
  vi.mocked(listWorkspaceData).mockResolvedValue({
    sources: [source],
    invalidEntries: [{ id: "broken", reason: "Dataset record is invalid." }],
  });
  render(<Harness projects={[]} />);
  expect(
    await screen.findByRole("button", {
      name: /places.geojson, local-geojson/,
    }),
  ).toBeTruthy();
  expect(screen.getByText("Unavailable dataset broken")).toBeTruthy();
  expect(screen.getByText("Dataset record is invalid.")).toBeTruthy();
});

it("keeps preparation alive after closing the panel and returning to Data", async () => {
  const raster = projectSourceSchema.parse({
    ...source,
    label: "classes.tif",
    kind: "cog",
    locator: "workspace-data/" + source.id + "/data.tif",
  });
  const prepared = projectSourceSchema.parse({
    ...raster,
    id: "prepared-copy",
    label: "classes.tif (prepared)",
  });
  vi.mocked(listWorkspaceData).mockResolvedValue({
    sources: [raster],
    invalidEntries: [],
  });
  const job = {
    id: "preparation",
    projectId: "workspace:" + source.id,
    status: "running" as const,
    events: [],
    createdAt: "now",
    updatedAt: "now",
  };
  vi.mocked(startWorkspaceRasterPreparation).mockResolvedValue(job);
  let finish!: (value: any) => void;
  vi.mocked(getConversionJob).mockImplementation(
    () =>
      new Promise((resolve) => {
        finish = resolve;
      }),
  );
  render(<Harness projects={[]} />);
  await userEvent.click(
    await screen.findByRole("button", { name: /classes.tif, cog/ }),
  );
  await userEvent.click(
    screen.getByRole("button", { name: "Prepare faster map copy" }),
  );
  await screen.findByText("Creating a Cloud Optimized GeoTIFF (COG)");
  await userEvent.keyboard("{Escape}");
  await userEvent.click(screen.getByRole("button", { name: "Back to data" }));
  await waitFor(() => expect(finish).toBeTypeOf("function"), { timeout: 2000 });
  finish({
    ...job,
    status: "succeeded",
    events: [
      {
        protocol: "earth-stories/conversion/v1",
        requestId: job.id,
        type: "result",
        status: "succeeded",
        output: { source: prepared },
        tools: [],
        warnings: [],
      },
    ],
  });
  expect(
    await screen.findByRole("button", {
      name: /classes.tif \(prepared\), cog/,
    }),
  ).toBeTruthy();
  expect(startWorkspaceRasterPreparation).toHaveBeenCalledTimes(1);
});

it("offers original download and deletion separately from opening a dataset", async () => {
  vi.mocked(listWorkspaceData).mockResolvedValue({
    sources: [source],
    invalidEntries: [],
  });
  vi.mocked(deleteWorkspaceData).mockResolvedValue(undefined);
  render(<Harness projects={[]} />);
  await userEvent.click(
    await screen.findByRole("button", { name: "Actions for places.geojson" }),
  );
  const download = await screen.findByRole("menuitem", {
    name: /Download original/,
  });
  expect(download.getAttribute("href")).toBe(
    `/api/data-library/${source.id}/original`,
  );
  await userEvent.click(
    screen.getByRole("menuitem", { name: "Delete dataset…" }),
  );
  expect(screen.getByRole("alertdialog")).toBeTruthy();
  expect(deleteWorkspaceData).not.toHaveBeenCalled();
  await userEvent.click(
    within(screen.getByRole("alertdialog")).getByRole("button", {
      name: "Delete dataset",
    }),
  );
  await waitFor(() =>
    expect(deleteWorkspaceData).toHaveBeenCalledWith(source.id),
  );
  await waitFor(() =>
    expect(
      screen.queryByRole("button", { name: /places.geojson, local-geojson/ }),
    ).toBeNull(),
  );
});

it.each(["tif", "zip"])(
  "automatically prepares an uploaded %s and opens only its ready representation",
  async (extension) => {
    const raster = projectSourceSchema.parse({
      id: source.id,
      label: `survey.${extension}`,
      kind: extension === "zip" ? "pmtiles" : "cog",
      tileType: "vector",
      locator: `workspace-data/${source.id}/data.${extension}`,
      delivery: "included",
    });
    const ready = {
      ...raster,
      locator: `workspace-data/${source.id}/prepared.${extension === "zip" ? "pmtiles" : "tif"}`,
    };
    vi.mocked(listWorkspaceData).mockResolvedValue({
      sources: [],
      invalidEntries: [],
    });
    vi.mocked(uploadWorkspaceData).mockResolvedValue(raster);
    vi.mocked(startWorkspaceRasterPreparation).mockResolvedValue({
      id: "auto",
      projectId: `workspace:${source.id}`,
      status: "succeeded",
      createdAt: "now",
      updatedAt: "now",
      events: [
        {
          protocol: "earth-stories/conversion/v1",
          requestId: "auto",
          type: "result",
          status: "succeeded",
          output: { source: ready },
          tools: [],
          warnings: [],
        },
      ],
    });
    render(<Harness projects={[]} />);
    await userEvent.click(
      screen.getAllByRole("button", { name: "Add data" })[0],
    );
    const dialog = screen.getByRole("dialog");
    await userEvent.upload(
      within(dialog).getByLabelText(/Local dataset/),
      new File(["pixels"], `survey.${extension}`, {
        type: extension === "zip" ? "application/zip" : "image/tiff",
      }),
    );
    await userEvent.click(
      within(dialog).getByRole("button", { name: "Add data" }),
    );
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    await userEvent.click(
      await screen.findByRole("button", {
        name: new RegExp("survey\\." + extension + ","),
      }),
    );
    await screen.findByText("Dataset preview");
    expect(startWorkspaceRasterPreparation).toHaveBeenCalledWith(source.id);
    expect(
      screen.queryByRole("button", { name: "Prepare faster map copy" }),
    ).toBeNull();
    const information = screen.getByRole("button", {
      name: /Dataset information/,
    });
    expect(information.getAttribute("aria-expanded")).toBe("false");
    expect(
      screen.queryByRole("link", { name: /Download original/ }),
    ).toBeNull();
    information.focus();
    await userEvent.keyboard("{Enter}");
    expect(information.getAttribute("aria-expanded")).toBe("true");
    expect(
      screen.getByRole("link", { name: /Download original/ }),
    ).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: "Edit details" }));
    expect(
      within(screen.getByRole("dialog")).getByRole("link", {
        name: /Download original/,
      }),
    ).toBeTruthy();
    await userEvent.click(
      within(screen.getByRole("dialog")).getByRole("button", {
        name: "Delete dataset",
      }),
    );
    expect(screen.getByRole("alertdialog")).toBeTruthy();
  },
);

it("keeps used datasets downloadable and explains deletion with story links", async () => {
  vi.mocked(listWorkspaceData).mockResolvedValue({
    sources: [source],
    invalidEntries: [],
  });
  vi.mocked(openProject).mockResolvedValue({
    ...project,
    sources: [...project.sources, source],
  });
  render(<Harness projects={[summary]} />);
  await userEvent.click(
    await screen.findByRole("button", { name: "Actions for places.geojson" }),
  );
  expect(
    screen.getByRole("menuitem", { name: /Download original/ }),
  ).toBeTruthy();
  await userEvent.click(
    screen.getByRole("menuitem", { name: "Delete dataset…" }),
  );
  const panel = await screen.findByRole("dialog");
  expect(
    within(panel).getByText(/Remove.*stories before deleting/),
  ).toBeTruthy();
  expect(
    within(panel)
      .getByRole("link", { name: project.metadata.title })
      .getAttribute("href"),
  ).toBe(`/stories/${project.id}`);
  expect(deleteWorkspaceData).not.toHaveBeenCalled();
});

it("edits details from the table without opening the map", async () => {
  vi.mocked(listWorkspaceData).mockResolvedValue({
    sources: [source],
    invalidEntries: [],
  });
  vi.mocked(updateWorkspaceData).mockImplementation(async (next) => next);
  render(<Harness projects={[]} />);
  await userEvent.click(
    await screen.findByRole("button", { name: "Actions for places.geojson" }),
  );
  await userEvent.click(screen.getByRole("menuitem", { name: "Edit details" }));
  fireEvent.change(screen.getByLabelText("Source label"), {
    target: { value: "Renamed places" },
  });
  await userEvent.click(screen.getByRole("button", { name: "Save changes" }));
  expect(
    await screen.findByRole("button", {
      name: /Renamed places, local-geojson/,
    }),
  ).toBeTruthy();
  expect(screen.queryByText("Dataset preview")).toBeNull();
});

it("offers connection removal without a file download and returns focus after Escape", async () => {
  const connected = projectSourceSchema.parse({
    id: "remote",
    label: "Remote",
    kind: "cog",
    locator: "https://example.com/data.tif",
    delivery: "connected",
  });
  vi.mocked(listWorkspaceData).mockResolvedValue({
    sources: [connected],
    invalidEntries: [],
  });
  render(<Harness projects={[]} />);
  const trigger = await screen.findByRole("button", {
    name: "Actions for Remote",
  });
  trigger.focus();
  await userEvent.keyboard("{Enter}");
  expect(
    await screen.findByRole("menuitem", { name: "Open source" }),
  ).toHaveProperty("href", "https://example.com/data.tif");
  expect(
    screen.queryByRole("menuitem", { name: /Download original/ }),
  ).toBeNull();
  await userEvent.keyboard("{Escape}");
  await waitFor(() => expect(document.activeElement).toBe(trigger));
  await userEvent.click(trigger);
  await userEvent.click(
    screen.getByRole("menuitem", { name: "Remove connection…" }),
  );
  expect(
    await screen.findByRole("alertdialog", { name: "Remove connection?" }),
  ).toBeTruthy();
  await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
  expect(deleteWorkspaceData).not.toHaveBeenCalled();
});

it("shows story ownership through usage and a management link without claiming an original exists", async () => {
  vi.mocked(listWorkspaceData).mockResolvedValue({
    sources: [],
    invalidEntries: [],
  });
  vi.mocked(openProject).mockResolvedValue({ ...project, sources: [source] });
  render(<Harness projects={[summary]} />);
  await userEvent.click(
    await screen.findByRole("button", { name: "Usage of places.geojson" }),
  );
  expect(
    within(screen.getByRole("dialog")).getByRole("link", {
      name: project.metadata.title,
    }),
  ).toBeTruthy();
  await waitFor(() =>
    expect(screen.getByRole("dialog").contains(document.activeElement)).toBe(
      true,
    ),
  );
  await userEvent.keyboard("{Escape}");
  await userEvent.click(
    await screen.findByRole("button", { name: "Actions for places.geojson" }),
  );
  expect(
    screen
      .getByRole("menuitem", { name: "Manage in story" })
      .getAttribute("href"),
  ).toBe(`/stories/${project.id}`);
  expect(screen.getByRole("menuitem", { name: "Edit details" })).toBeTruthy();
  expect(
    screen.queryByRole("menuitem", { name: /Download original/ }),
  ).toBeNull();
});

it("adds all files in a batch to the library without requiring a story", async () => {
  vi.mocked(listWorkspaceData).mockResolvedValue({
    sources: [],
    invalidEntries: [],
  });
  vi.mocked(uploadWorkspaceData)
    .mockResolvedValueOnce({ ...source, label: "first.geojson" })
    .mockResolvedValueOnce({
      ...source,
      id: "second-source",
      label: "second.geojson",
    });
  render(<Harness projects={[]} />);
  await userEvent.click(screen.getAllByRole("button", { name: "Add data" })[0]);
  const dialog = screen.getByRole("dialog");
  await userEvent.upload(within(dialog).getByLabelText(/Local datasets/), [
    new File(["{}"], "first.geojson"),
    new File(["{}"], "second.geojson"),
  ]);
  await userEvent.click(
    within(dialog).getByRole("button", { name: "Add data" }),
  );

  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  expect(
    await screen.findByRole("button", { name: /first.geojson, local-geojson/ }),
  ).toBeTruthy();
  expect(
    await screen.findByRole("button", {
      name: /second.geojson, local-geojson/,
    }),
  ).toBeTruthy();
});

it.each(["Cancel", "Close panel", "Escape"])(
  "confirms %s during an upload, removes the whole batch, and starts fresh next time",
  async (dismiss) => {
    vi.mocked(listWorkspaceData).mockResolvedValue({
      sources: [],
      invalidEntries: [],
    });
    vi.mocked(uploadWorkspaceData)
      .mockResolvedValueOnce(source)
      .mockImplementationOnce(
        (_file, _progress, signal) =>
          new Promise((_resolve, reject) =>
            signal?.addEventListener("abort", () =>
              reject(new DOMException("Aborted", "AbortError")),
            ),
          ),
      );
    vi.mocked(cancelUploadBatch).mockResolvedValue({ removed: [source.id] });
    render(<Harness projects={[]} />);
    await userEvent.click(
      screen.getAllByRole("button", { name: "Add data" })[0],
    );
    const dialog = screen.getByRole("dialog");
    await userEvent.upload(within(dialog).getByLabelText(/Local datasets/), [
      new File(["{}"], "first.geojson"),
      new File(["{}"], "second.geojson"),
    ]);
    await userEvent.click(
      within(dialog).getByRole("button", { name: "Add data" }),
    );
    await waitFor(() => expect(uploadWorkspaceData).toHaveBeenCalledTimes(2));
    expect(within(dialog).queryByLabelText(/Local datasets/)).toBeNull();
    expect(
      within(dialog).queryByRole("button", { name: "Add data" }),
    ).toBeNull();
    expect(
      within(dialog).queryByRole("button", { name: "Connect source" }),
    ).toBeNull();
    const close = async () =>
      dismiss === "Escape"
        ? userEvent.keyboard("{Escape}")
        : userEvent.click(
            within(dialog).getByRole("button", { name: dismiss }),
          );
    await close();
    let confirmation = await screen.findByRole("alertdialog");
    expect(cancelUploadBatch).not.toHaveBeenCalled();
    await waitFor(() =>
      expect(getComputedStyle(confirmation).pointerEvents).not.toBe("none"),
    );
    await userEvent.click(
      within(confirmation).getByRole("button", { name: "Keep uploading" }),
    );
    await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
    await waitFor(() =>
      expect(getComputedStyle(dialog).pointerEvents).not.toBe("none"),
    );
    await close();
    confirmation = await screen.findByRole("alertdialog");
    await waitFor(() =>
      expect(getComputedStyle(confirmation).pointerEvents).not.toBe("none"),
    );
    await userEvent.click(
      within(confirmation).getByRole("button", {
        name: "Cancel upload and remove files",
      }),
    );
    await waitFor(() => {
      expect(screen.queryByRole("alertdialog")).toBeNull();
      expect(screen.queryByRole("dialog")).toBeNull();
    });
    expect(cancelUploadBatch).toHaveBeenCalledWith("upload-session");
    expect(
      screen.queryByRole("button", { name: /places.geojson, local-geojson/ }),
    ).toBeNull();
    await userEvent.click(
      screen.getAllByRole("button", { name: "Add data" })[0],
    );
    expect(screen.getByLabelText(/Local datasets/)).toBeTruthy();
    expect(screen.queryByText("first.geojson")).toBeNull();
  },
);

it("shows preparation inline and retains cleanup errors for retry before closing", async () => {
  const raster = projectSourceSchema.parse({
    ...source,
    kind: "cog",
    label: "classes.tif",
    locator: `workspace-data/${source.id}/data.tif`,
  });
  vi.mocked(listWorkspaceData).mockResolvedValue({
    sources: [],
    invalidEntries: [],
  });
  vi.mocked(uploadWorkspaceData).mockResolvedValue(raster);
  vi.mocked(startWorkspaceRasterPreparation).mockResolvedValue({
    id: "running",
    projectId: "workspace:" + source.id,
    status: "running",
    events: [],
    createdAt: "now",
    updatedAt: "now",
  });
  vi.mocked(getConversionJob).mockImplementation(() => new Promise(() => {}));
  vi.mocked(cancelUploadBatch)
    .mockRejectedValueOnce(
      new Error("Files are still in use. Retry cancellation."),
    )
    .mockResolvedValueOnce({ removed: [source.id] });
  render(<Harness projects={[]} />);
  await userEvent.click(screen.getAllByRole("button", { name: "Add data" })[0]);
  await userEvent.upload(
    screen.getByLabelText(/Local datasets/),
    new File(["pixels"], "classes.tif"),
  );
  const dialog = screen.getByRole("dialog");
  await userEvent.click(
    within(dialog).getByRole("button", { name: "Add data" }),
  );
  await within(dialog).findByText("Creating a Cloud Optimized GeoTIFF (COG)");
  expect(screen.getAllByRole("dialog")).toHaveLength(1);
  expect(
    within(dialog).queryByRole("button", { name: "Cancel preparation" }),
  ).toBeNull();
  await userEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));
  const confirmation = await screen.findByRole("alertdialog");
  await waitFor(() =>
    expect(getComputedStyle(confirmation).pointerEvents).not.toBe("none"),
  );
  await userEvent.click(
    within(confirmation).getByRole("button", {
      name: "Cancel upload and remove files",
    }),
  );
  expect(
    (await within(confirmation).findByRole("alert")).textContent,
  ).toContain("Files are still in use");
  expect(screen.getByRole("dialog", { hidden: true })).toBeTruthy();
  await userEvent.click(
    within(confirmation).getByRole("button", {
      name: "Cancel upload and remove files",
    }),
  );
  await waitFor(() => {
    expect(screen.queryByRole("alertdialog")).toBeNull();
    expect(screen.queryByRole("dialog")).toBeNull();
  });
  expect(cancelUploadBatch).toHaveBeenCalledTimes(2);
});
