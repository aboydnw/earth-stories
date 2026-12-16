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
import { afterEach, expect, it, vi } from "vitest";
import {
  projectSourceSchema,
  storyProjectSchema,
} from "@earth-stories/story-schema";
import { EarthStoriesProvider } from "@earth-stories/ui";
import { DataWorkspace } from "./DataWorkspace";
import {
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
afterEach(() => {
  cleanup();
  vi.resetAllMocks();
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
  fireEvent.submit(submit.closest("form")!);
  expect(
    await screen.findByText(/was added to the shared workspace library/),
  ).toBeTruthy();
  expect(uploadWorkspaceData).toHaveBeenCalledWith(
    file,
    expect.any(Function),
    expect.any(AbortSignal),
  );
  expect(updateWorkspaceData).not.toHaveBeenCalled();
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
  const download = await screen.findByRole("link", {
    name: /Download original/,
  });
  expect(download.getAttribute("href")).toBe(
    `/api/data-library/${source.id}/original`,
  );
  await userEvent.click(
    screen.getByRole("button", { name: "Delete places.geojson" }),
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
    fireEvent.submit(
      within(dialog).getByRole("button", { name: "Add data" }).closest("form")!,
    );
    await userEvent.click(
      await screen.findByRole("button", { name: "Open map" }),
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
