// @vitest-environment jsdom
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { EarthStoriesProvider } from "@earth-stories/ui";
import {
  storyProjectSchema,
  createDefaultSourceProvenance,
  type StoryProject,
  type PublicationManifest,
} from "@earth-stories/story-schema";
import { readFile } from "node:fs/promises";
import { App } from "./App";
vi.mock("./ChapterCanvas", () => ({
  ChapterCanvas: ({
    focusedManifest,
  }: {
    focusedManifest: PublicationManifest | null;
  }) => (
    <div data-testid="canvas">{JSON.stringify(focusedManifest?.assets)}</div>
  ),
}));
const api = vi.hoisted(() => ({
  openProject: vi.fn(),
  listProjects: vi.fn(),
  saveProject: vi.fn(),
  getExamples: vi.fn(),
  importAsset: vi.fn(),
  uploadWorkspaceData: vi.fn(),
  listWorkspaceData: vi.fn(),
}));
vi.mock("./api", async (original) => ({
  ...(await original<typeof import("./api")>()),
  ...api,
}));
let project: StoryProject;
beforeEach(async () => {
  project = storyProjectSchema.parse(
    JSON.parse(await readFile("fixtures/field-notes/story.json", "utf8")),
  );
  project.sources = [];
  project.dataAssets = [];
  project.chapters = [
    { id: "opening", type: "prose", title: "Opening", narrative: "" },
  ];
  api.listWorkspaceData.mockResolvedValue({ sources: [], invalidEntries: [] });
  api.openProject.mockResolvedValue(project);
  api.listProjects.mockResolvedValue([]);
  api.getExamples.mockResolvedValue({
    stories: [],
    connections: [
      {
        id: "boundaries",
        title: "States and provinces",
        description: "Example boundaries",
        kind: "pmtiles",
        tileType: "vector",
        locator: "https://example.org/admin.pmtiles",
        attribution: null,
        camera: { center: [0, 0], zoom: 2, bearing: 0, pitch: 0 },
      },
    ],
  });
  api.saveProject.mockImplementation(async (p) => {
    project = p;
    return p;
  });
  api.importAsset.mockImplementation(async (_id, file) => ({
    filename: file.name,
    path: `assets/${file.name}`,
    sizeBytes: 30,
  }));
  api.uploadWorkspaceData.mockImplementation(async (file) => ({
    id: "workspace-upload",
    kind: "local-geojson",
    label: file.name,
    path: `workspace-data/workspace-upload/${file.name}`,
    delivery: "included",
    attribution: null,
    sizeBytes: file.size,
    provenance: createDefaultSourceProvenance(),
  }));
  localStorage.clear();
  window.history.replaceState(null, "", `/stories/${project.id}`);
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  localStorage.clear();
});
async function openEditor() {
  render(
    <EarthStoriesProvider>
      <App />
    </EarthStoriesProvider>,
  );
  await screen.findByRole("button", { name: "Publish" });
}
async function save() {
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  fireEvent.click(screen.getByRole("button", { name: /^Save$/ }));
  await waitFor(() => expect(api.saveProject).toHaveBeenCalled());
  return api.saveProject.mock.calls.at(-1)![0] as StoryProject;
}
it("creates a map immediately, then fills that chapter from an example", async () => {
  await openEditor();
  fireEvent.click(screen.getByRole("button", { name: /Add chapter/ }));
  fireEvent.click(screen.getByRole("menuitem", { name: /^Map/ }));
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(
    screen
      .getByRole("button", { name: /02\s*Map\s*map/ })
      .getAttribute("aria-current"),
  ).toBe("page");
  const before = await save();
  expect(before.chapters).toHaveLength(2);
  expect(before.chapters[1].type).toBe("map");
  const id = before.chapters[1].id;
  fireEvent.click(screen.getByRole("button", { name: "Add layer" }));
  fireEvent.click(
    await screen.findByRole("button", { name: /States and provinces/ }),
  );
  api.saveProject.mockClear();
  const after = await save();
  expect(after.chapters).toHaveLength(2);
  expect(after.chapters[1]).toMatchObject({
    id,
    type: "map",
    sourceId: after.sources[0].id,
  });
});
it.each(["map", "scrolly"] as const)(
  "uploads an overlay to the selected %s through the shared library",
  async (type) => {
    project.sources = [
      {
        id: "base",
        kind: "local-geojson",
        label: "Base map",
        path: "assets/base.geojson",
        delivery: "included",
        attribution: null,
        sizeBytes: 30,
        provenance: createDefaultSourceProvenance(),
      },
    ];
    project.chapters = [
      {
        id: "map",
        title: "My map",
        type,
        narrative: "Keep this",
        sourceId: "base",
        overlaySourceIds: [],
        camera: { center: [0, 0], zoom: 2, bearing: 0, pitch: 0 },
      },
    ];
    await openEditor();
    fireEvent.click(await screen.findByRole("button", { name: "Add layer" }));
    expect(await screen.findByRole("dialog")).toBeTruthy();
    fireEvent.change(await screen.findByLabelText(/Local dataset/), {
      target: {
        files: [
          new File(["{}"], "roads.geojson", { type: "application/json" }),
        ],
      },
    });
    fireEvent.click(screen.getByRole("button", { name: "Add dataset" }));
    await screen.findByText(/1 of 1 datasets ready/);
    fireEvent.click(screen.getByRole("button", { name: "Close panel" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(api.uploadWorkspaceData).toHaveBeenCalled();
    expect(api.importAsset).not.toHaveBeenCalled();
    const saved = await save();
    expect(saved.chapters).toHaveLength(1);
    expect(saved.chapters[0]).toMatchObject({
      sourceId: "base",
      overlaySourceIds: [saved.sources[1].id],
      narrative: "Keep this",
    });
    fireEvent.click(screen.getByRole("button", { name: "Add layer" }));
    await screen.findByRole("dialog");
    expect(screen.getByLabelText("Search data")).toBeTruthy();
    const library = screen
      .getByRole("heading", { name: "Data library" })
      .closest("section")!;
    expect(within(library).getAllByText("roads.geojson")).toHaveLength(1);
    fireEvent.change(screen.getByLabelText("Search data"), {
      target: { value: "States" },
    });
    expect(within(library).queryByText("roads.geojson")).toBeNull();
    expect(within(library).getByText("States and provinces")).toBeTruthy();
  },
);

it("uses shared workspace data in the pending chapter without overwriting draft text", async () => {
  const source = {
    id: "shared",
    kind: "local-geojson",
    label: "Shared coast",
    path: "workspace-data/shared/coast.geojson",
    delivery: "included",
    attribution: null,
    sizeBytes: 30,
    provenance: createDefaultSourceProvenance(),
  };
  api.listWorkspaceData.mockResolvedValue({
    sources: [source],
    invalidEntries: [],
  });
  await openEditor();
  fireEvent.click(screen.getByRole("button", { name: /Add chapter/ }));
  fireEvent.click(screen.getByRole("menuitem", { name: /^Map/ }));
  fireEvent.click(screen.getByRole("button", { name: "Add layer" }));
  const item = (await screen.findByText("Shared coast")).closest("article")!;
  fireEvent.click(
    within(item).getByRole("button", { name: "Use for chapter" }),
  );
  const saved = await save();
  expect(saved.sources).toContainEqual(source);
  expect(saved.chapters).toHaveLength(2);
  expect(saved.chapters[1]).toMatchObject({ type: "map", sourceId: "shared" });
});

it("keeps raw project files visible when shared data has the same relative path", async () => {
  project.dataAssets = [
    {
      id: "raw",
      label: "rainfall.nc",
      path: "assets/rainfall.nc",
      format: "netcdf",
      sizeBytes: 30,
      createdAt: new Date().toISOString(),
      preparedSourceId: null,
    },
  ];
  api.listWorkspaceData.mockResolvedValue({
    sources: [
      {
        id: "shared-rain",
        kind: "local-geojson",
        label: "Shared rain",
        path: "assets/rainfall.nc",
        delivery: "included",
        attribution: null,
        sizeBytes: 30,
        provenance: createDefaultSourceProvenance(),
      },
    ],
    invalidEntries: [],
  });
  await openEditor();
  fireEvent.click(screen.getByRole("button", { name: /Add chapter/ }));
  fireEvent.click(screen.getByRole("menuitem", { name: /^Map/ }));
  fireEvent.click(screen.getByRole("button", { name: "Add layer" }));
  await screen.findByText("Shared rain");
  expect(screen.getByText("rainfall.nc")).toBeTruthy();
  expect(screen.getByRole("button", { name: "Inspect" })).toBeTruthy();
});

it("rejects an incompatible inline image upload without changing the chapter", async () => {
  project.chapters = [
    {
      id: "image",
      type: "image",
      title: "Photo",
      narrative: "",
      sourceId: "missing-image",
      alt: "",
      caption: "",
    },
  ];
  await openEditor();
  fireEvent.change(screen.getByLabelText("Upload image"), {
    target: {
      files: [new File(["{}"], "roads.geojson", { type: "application/json" })],
    },
  });
  await screen.findByText("Choose a PNG, JPEG, WebP, or GIF image.");
  expect(api.importAsset).not.toHaveBeenCalled();
  expect(screen.queryByRole("dialog")).toBeNull();
});

it("creates an empty image chapter then uploads in the sidebar without adding a second chapter", async () => {
  await openEditor();
  fireEvent.click(screen.getByRole("button", { name: /Add chapter/ }));
  fireEvent.click(screen.getByRole("menuitem", { name: /^Image/ }));
  expect(screen.queryByRole("dialog")).toBeNull();
  let saved = await save();
  expect(saved.chapters).toHaveLength(2);
  expect(saved.chapters[1]).toMatchObject({ type: "image" });
  fireEvent.change(screen.getByLabelText("Upload image"), {
    target: {
      files: [new File(["image"], "photo.png", { type: "image/png" })],
    },
  });
  await screen.findByLabelText("Replace image");
  saved = await save();
  expect(saved.chapters).toHaveLength(2);
  expect(saved.sources).toHaveLength(1);
  expect(saved.chapters[1]).toMatchObject({ sourceId: saved.sources[0]!.id });
});

it("creates an empty chart and offers only table data for its initial source", async () => {
  await openEditor();
  fireEvent.click(screen.getByRole("button", { name: /Add chapter/ }));
  fireEvent.click(screen.getByRole("menuitem", { name: /More chapter types/ }));
  fireEvent.click(screen.getByRole("menuitem", { name: /^Chart/ }));
  expect(screen.queryByRole("dialog")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Choose data" }));
  expect(
    await screen.findByRole("dialog", { name: "Choose chart data" }),
  ).toBeTruthy();
  expect(screen.queryByText("Connect a public source")).toBeNull();
  expect(
    screen.queryByRole("button", { name: /States and provinces/ }),
  ).toBeNull();
  expect(screen.getByLabelText(/Choose a file/).getAttribute("accept")).toBe(
    ".csv",
  );
});

it("refreshes saved preview routing even when the draft changes during save", async () => {
  await openEditor();
  fireEvent.click(screen.getByRole("button", { name: /Add chapter/ }));
  fireEvent.click(screen.getByRole("menuitem", { name: /^Map/ }));
  fireEvent.click(screen.getByRole("button", { name: "Add layer" }));
  fireEvent.click(
    await screen.findByRole("button", { name: /States and provinces/ }),
  );
  expect(screen.getByTestId("canvas").textContent).toContain(
    "https://example.org/admin.pmtiles",
  );
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  let finish!: (value: StoryProject) => void;
  api.saveProject.mockImplementationOnce(
    () =>
      new Promise<StoryProject>((resolve) => {
        finish = resolve;
      }),
  );
  fireEvent.click(screen.getByRole("button", { name: /^Save$/ }));
  await waitFor(() => expect(api.saveProject).toHaveBeenCalled());
  fireEvent.change(screen.getByLabelText("Chapter title"), {
    target: { value: "Edited while saving" },
  });
  const submitted = api.saveProject.mock.calls.at(-1)![0] as StoryProject;
  await act(async () => finish(structuredClone(submitted)));
  await waitFor(() =>
    expect(screen.getByTestId("canvas").textContent).toContain("/content"),
  );
  expect(
    (screen.getByLabelText("Chapter title") as HTMLInputElement).value,
  ).toBe("Edited while saving");
});

it.each([
  ["histogram", ".tif,.tiff", "wrong.nc"],
  ["timeseries", ".nc,.netcdf,.h5,.hdf5", "wrong.tif"],
])(
  "restricts %s chart uploads before importing",
  async (kind, accept, filename) => {
    await openEditor();
    fireEvent.click(screen.getByRole("button", { name: /Add chapter/ }));
    fireEvent.click(
      screen.getByRole("menuitem", { name: /More chapter types/ }),
    );
    fireEvent.click(screen.getByRole("menuitem", { name: /^Chart/ }));
    fireEvent.change(screen.getByLabelText("Chart source"), {
      target: { value: kind },
    });
    fireEvent.click(screen.getByRole("button", { name: "Choose data" }));
    await screen.findByRole("dialog", { name: "Choose chart data" });
    const input = screen.getByLabelText(/Choose a file/);
    expect(input.getAttribute("accept")).toBe(accept);
    fireEvent.change(input, {
      target: { files: [new File(["data"], filename)] },
    });
    await screen.findByText(/Choose a compatible chart file/);
    expect(api.importAsset).not.toHaveBeenCalled();
  },
);

it.each(["map", "scrolly"] as const)(
  "attaches a batch to one %s with one primary and additional overlays",
  async (type) => {
    project.chapters = [
      {
        id: "map",
        type,
        title: "Batch map",
        narrative: "",
        sourceId: "missing-map",
        overlaySourceIds: [],
        camera: { center: [0, 0], zoom: 2, bearing: 0, pitch: 0 },
      },
    ];
    api.uploadWorkspaceData.mockImplementation(async (file: File) => ({
      id: file.name,
      kind: "local-geojson",
      label: file.name,
      path: "workspace-data/" + file.name + "/data.geojson",
      delivery: "included",
      attribution: null,
      sizeBytes: file.size,
      provenance: createDefaultSourceProvenance(),
    }));
    await openEditor();
    fireEvent.click(screen.getByRole("button", { name: "Add layer" }));
    fireEvent.change(await screen.findByLabelText(/Local datasets/), {
      target: {
        files: [
          new File(["{}"], "first.geojson"),
          new File(["{}"], "second.geojson"),
        ],
      },
    });
    fireEvent.click(screen.getByRole("button", { name: "Add datasets" }));
    await screen.findByText(/2 of 2 datasets ready/);
    fireEvent.click(screen.getByRole("button", { name: "Close panel" }));
    const saved = await save();
    expect(saved.sources).toHaveLength(2);
    expect(saved.chapters).toHaveLength(1);
    expect(saved.chapters[0]).toMatchObject({
      sourceId: "first.geojson",
      overlaySourceIds: ["second.geojson"],
    });
  },
);
