// @vitest-environment jsdom
import {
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
} from "@earth-stories/story-schema";
import { readFile } from "node:fs/promises";
import { App } from "./App";
vi.mock("./ChapterCanvas", () => ({
  ChapterCanvas: () => <div>Map canvas</div>,
}));
const api = vi.hoisted(() => ({
  openProject: vi.fn(),
  listProjects: vi.fn(),
  saveProject: vi.fn(),
  getExamples: vi.fn(),
  importAsset: vi.fn(),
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
  fireEvent.click(screen.getByRole("button", { name: /^Save$/ }));
  await waitFor(() => expect(api.saveProject).toHaveBeenCalled());
  return api.saveProject.mock.calls.at(-1)![0] as StoryProject;
}
it("creates a map immediately, then fills that chapter from an example", async () => {
  await openEditor();
  fireEvent.click(screen.getByRole("button", { name: /Add chapter/ }));
  fireEvent.click(screen.getByRole("menuitem", { name: /^Map/ }));
  expect(screen.getByText("Choose chapter data")).toBeTruthy();
  const before = await save();
  expect(before.chapters).toHaveLength(2);
  expect(before.chapters[1].type).toBe("map");
  const id = before.chapters[1].id;
  fireEvent.click(screen.getByRole("button", { name: /States and provinces/ }));
  api.saveProject.mockClear();
  const after = await save();
  expect(after.chapters).toHaveLength(2);
  expect(after.chapters[1]).toMatchObject({
    id,
    type: "map",
    sourceId: after.sources[0].id,
  });
});
it("uploads an overlay to the selected map and shows one library entry per file", async () => {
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
      type: "map",
      title: "My map",
      narrative: "Keep this",
      sourceId: "base",
      overlaySourceIds: [],
      camera: { center: [0, 0], zoom: 2, bearing: 0, pitch: 0 },
    },
  ];
  await openEditor();
  fireEvent.click(screen.getByRole("button", { name: /^Layers / }));
  fireEvent.click(await screen.findByRole("button", { name: "Add overlay" }));
  expect(screen.queryByRole("dialog")).toBeNull();
  fireEvent.change(screen.getByLabelText(/Choose a file/), {
    target: {
      files: [new File(["{}"], "roads.geojson", { type: "application/json" })],
    },
  });
  await screen.findByRole("heading", { name: "My map" });
  const saved = await save();
  expect(saved.chapters).toHaveLength(1);
  expect(saved.chapters[0]).toMatchObject({
    sourceId: "base",
    overlaySourceIds: [saved.sources[1].id],
    narrative: "Keep this",
  });
  fireEvent.click(screen.getByRole("button", { name: "Change" }));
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
});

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
  const item = (await screen.findByText("Shared coast")).closest("article")!;
  fireEvent.click(
    within(item).getByRole("button", { name: "Use for chapter" }),
  );
  const saved = await save();
  expect(saved.sources).toContainEqual(source);
  expect(saved.chapters).toHaveLength(2);
  expect(saved.chapters[1]).toMatchObject({ type: "map", sourceId: "shared" });
});
