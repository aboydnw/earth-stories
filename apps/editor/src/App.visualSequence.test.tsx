import { createArtworkScene, sceneSchema } from "@earth-stories/story-schema";
// @vitest-environment jsdom
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { EarthStoriesProvider } from "@earth-stories/ui";
import { ProjectStore } from "@earth-stories/project-store";
import {
  artworkAccentSchema,
  artworkSequenceSchema,
  type StoryProject,
  type ArtworkSequence as VisualSequence,
} from "@earth-stories/story-schema";
import { App } from "./App";

const api = vi.hoisted(() => ({
  openProject: vi.fn(),
  listProjects: vi.fn(),
  saveProject: vi.fn(),
  getExamples: vi.fn(),
}));
vi.mock("./api", async (original) => ({
  ...(await original<typeof import("./api")>()),
  ...api,
}));
// Exercise the App callback boundary: the current inspector does not expose
// step extension, but any caller must preserve existing companion artwork.
vi.mock("./VisualSequenceInspector", () => ({
  VisualSequenceInspector: ({
    sequence,
    onChange,
  }: {
    sequence: VisualSequence;
    onChange: (next: VisualSequence) => void;
  }) => (
    <>
      <button
        onClick={() =>
          onChange({
            ...sequence,
            steps: [
              { chapterId: "opening", start: 0, end: 0.5 },
              { chapterId: "ending", start: 0.5, end: 1 },
            ],
          })
        }
      >
        Extend scene over companion artwork
      </button>
      <button
        onClick={() => onChange({ ...sequence, caption: "Updated caption" })}
      >
        Update scene caption
      </button>
    </>
  ),
}));

let directory: string | undefined;
afterEach(async () => {
  cleanup();
  vi.clearAllMocks();
  vi.unstubAllGlobals();
  localStorage.clear();
  window.history.replaceState(null, "", "/");
  if (directory) await rm(directory, { recursive: true, force: true });
});

it("blocks a conflicting scene edit with an explanation and preserves artwork through a subsequent valid save", async () => {
  directory = await mkdtemp(join(tmpdir(), "earth-app-visual-sequence-"));
  const store = new ProjectStore(directory);
  let project = await store.create({ title: "River story" });
  const scene = {
    width: 1000,
    height: 500,
    layers: [{ id: "river", kind: "path", pathData: "M 0 0 L 1 0 L .5 1 Z" }],
  };
  project.chapters = [
    {
      id: "opening",
      type: "prose",
      title: "Opening",
      narrative: "A fictional river.",
    },
    {
      id: "ending",
      type: "prose",
      title: "Ending",
      narrative: "At the river mouth.",
    },
  ];
  project.artworkScenes = [
    createArtworkScene(sceneSchema.parse(scene), "river-artwork", "River"),
  ];
  project.visualSequences = [
    artworkSequenceSchema.parse({
      id: "river-scene",
      alt: "Illustrative river",
      caption: "Original caption",
      sceneId: "river-artwork",
      steps: [{ chapterId: "opening", start: 0, end: 1 }],
    }),
  ];
  project.visualAccents = [
    artworkAccentSchema.parse({
      id: "river-mouth",
      chapterId: "ending",
      alt: "Illustrative river mouth",
      placement: "trailing",
      sceneId: "river-artwork",
    }),
  ];
  project = await store.save(project.id, project);
  api.openProject.mockResolvedValue(project);
  api.listProjects.mockImplementation(() => store.list());
  api.getExamples.mockResolvedValue(null);
  api.saveProject.mockImplementation((value: StoryProject) =>
    store.save(value.id, value),
  );
  localStorage.clear();
  window.history.replaceState(null, "", `/stories/${project.id}`);
  render(
    <EarthStoriesProvider>
      <App />
    </EarthStoriesProvider>,
  );
  fireEvent.click(
    await screen.findByRole("button", { name: /Story settings/i }),
  );
  fireEvent.click(
    await screen.findByRole("button", {
      name: "Extend scene over companion artwork",
    }),
  );
  expect((await screen.findByRole("alert")).textContent).toContain(
    "Remove the companion artwork explicitly before extending a scene over it",
  );
  expect(api.saveProject).not.toHaveBeenCalled();

  fireEvent.click(screen.getByRole("button", { name: "Update scene caption" }));
  expect(screen.queryByRole("alert")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: /^Save$/ }));
  await waitFor(() => expect(api.saveProject).toHaveBeenCalledTimes(1));
  await waitFor(async () => {
    const reopened = await store.read(project.id);
    expect(reopened.visualSequences).toEqual([
      { ...project.visualSequences![0]!, caption: "Updated caption" },
    ]);
    expect(reopened.visualAccents).toEqual(project.visualAccents);
  });
  expect(screen.queryByRole("alert")).toBeNull();
});

it("edits the visible enclosing artwork without changing the nested illustration", async () => {
  const { makeArtworkProject } =
    await import("../../../packages/story-schema/src/test-fixtures/artwork.js");
  directory = await mkdtemp(join(tmpdir(), "earth-app-artwork-"));
  const store = new ProjectStore(directory);
  const created = await store.create({ title: "Fjord" });
  const project = await store.save(created.id, {
    ...makeArtworkProject(),
    id: created.id,
    metadata: { ...created.metadata, title: "Fjord" },
  });
  api.openProject.mockResolvedValue(project);
  api.listProjects.mockImplementation(() => store.list());
  api.getExamples.mockResolvedValue(null);
  api.saveProject.mockImplementation((value: StoryProject) =>
    store.save(value.id, value),
  );
  window.history.replaceState(null, "", `/stories/${project.id}`);
  const { container } = render(
    <EarthStoriesProvider>
      <App />
    </EarthStoriesProvider>,
  );
  await screen.findByRole("button", { name: /Story settings/i });
  await waitFor(() =>
    expect(
      container.querySelector(
        '[data-artwork-kind="sequence"] [data-layer-id="original-image"]',
      ),
    ).not.toBeNull(),
  );
  fireEvent.pointerDown(
    container.querySelector(
      '[data-artwork-kind="sequence"] [data-layer-id="original-image"]',
    )!,
  );
  const position = await screen.findByLabelText("Horizontal position");
  fireEvent.change(position, { target: { value: "0.2" } });
  fireEvent.click(screen.getByRole("button", { name: /^Save$/ }));
  await waitFor(async () => {
    const saved = await store.read(project.id);
    expect(saved.artworkScenes[1]!.layers[0]!.x).toBe(0.2);
    expect(saved.artworkScenes[0]).toEqual(project.artworkScenes[0]);
  });
  class Pointer extends MouseEvent {
    pointerId: number;
    constructor(type: string, init: MouseEventInit & { pointerId?: number }) {
      super(type, init);
      this.pointerId = init.pointerId ?? 1;
    }
  }
  vi.stubGlobal("PointerEvent", Pointer);
  const svg = container.querySelector<SVGSVGElement>(
    '[data-artwork-kind="sequence"]',
  )!;
  Object.defineProperty(svg, "getScreenCTM", {
    value: () => ({ inverse: () => ({ a: 2, b: 0, c: 0, d: 2, e: 0, f: 0 }) }),
  });
  const image = svg.querySelector('[data-layer-id="original-image"]')!;
  fireEvent.pointerDown(image, {
    clientX: 100,
    clientY: 100,
    pointerId: 1,
    bubbles: true,
  });
  fireEvent.pointerMove(svg, {
    clientX: 200,
    clientY: 100,
    pointerId: 1,
    bubbles: true,
  });
  expect(
    Number(
      (screen.getByLabelText("Horizontal position") as HTMLInputElement).value,
    ),
  ).toBeCloseTo(0.4);
  fireEvent.pointerCancel(svg, { pointerId: 1, bubbles: true });
  expect(
    Number(
      (screen.getByLabelText("Horizontal position") as HTMLInputElement).value,
    ),
  ).toBeCloseTo(0.2);
  fireEvent.pointerDown(image, {
    clientX: 100,
    clientY: 100,
    pointerId: 2,
    bubbles: true,
  });
  fireEvent.pointerMove(svg, {
    clientX: 200,
    clientY: 100,
    pointerId: 2,
    bubbles: true,
  });
  fireEvent.pointerUp(svg, {
    clientX: 200,
    clientY: 100,
    pointerId: 2,
    bubbles: true,
  });
  fireEvent.click(screen.getByRole("button", { name: "Undo artwork" }));
  expect(
    Number(
      (screen.getByLabelText("Horizontal position") as HTMLInputElement).value,
    ),
  ).toBeCloseTo(0.2);
  fireEvent.pointerDown(
    container.querySelector(
      '[data-artwork-kind="chapter"] [data-layer-id="old-shape"]',
    )!,
  );
  expect(
    ((await screen.findByLabelText("Object name")) as HTMLInputElement).value,
  ).toBe("Shape 1");
});
