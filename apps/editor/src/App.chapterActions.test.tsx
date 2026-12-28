// @vitest-environment jsdom
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { EarthStoriesProvider } from "@earth-stories/ui";
import { ProjectStore } from "@earth-stories/project-store";
import type { StoryProject } from "@earth-stories/story-schema";
import type { ComponentProps } from "react";
import type { ChapterRail } from "./ChapterRail";
import type { ChapterInspector } from "./ChapterInspector";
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
let rail: ComponentProps<typeof ChapterRail>;
let inspector: ComponentProps<typeof ChapterInspector>;
vi.mock("./ChapterRail", () => ({
  ChapterRail: (props: typeof rail) => {
    rail = props;
    return null;
  },
}));
vi.mock("./ChapterInspector", () => ({
  ChapterInspector: (props: typeof inspector) => {
    inspector = props;
    return null;
  },
}));
let directory: string;
let store: ProjectStore;
let project: StoryProject;
beforeEach(async () => {
  directory = await mkdtemp(join(tmpdir(), "earth-app-saving-"));
  store = new ProjectStore(directory);
  project = await store.create({ title: "River story" });
  project.chapters = [
    {
      id: "opening",
      type: "prose",
      title: "Opening",
      narrative: "A fictional river.",
    },
  ];
  project.chapters.push({
    id: "ending",
    type: "prose",
    title: "Ending",
    narrative: "Second chapter.",
  });
  project = await store.save(project.id, project);
  api.openProject.mockResolvedValue(project);
  api.listProjects.mockImplementation(() => store.list());
  api.getExamples.mockResolvedValue(null);
  api.saveProject.mockImplementation((value: StoryProject) =>
    store.save(value.id, value),
  );
  localStorage.clear();
  window.history.replaceState(null, "", `/stories/${project.id}`);
});
afterEach(async () => {
  cleanup();
  // Finish writes before removing the disposable workspace.
  await Promise.all(
    api.saveProject.mock.results
      .filter((result) => result.type === "return")
      .map((result) => result.value),
  );
  vi.restoreAllMocks();
  vi.clearAllMocks();
  localStorage.clear();
  await rm(directory, { recursive: true, force: true });
});
async function openEditor() {
  render(
    <EarthStoriesProvider>
      <App />
    </EarthStoriesProvider>,
  );
  await screen.findByRole("button", { name: "Publish" });
}
it.each(["duplicate", "delete"] as const)(
  "preserves a same-tick edit when %s acts on chapters",
  async (action) => {
    await openEditor();
    act(() => {
      inspector.onUpdateChapter({
        ...project.chapters[1]!,
        title: "Latest ending",
      });
      if (action === "duplicate") rail.onDuplicate();
      else rail.onDelete();
    });
    fireEvent.click(screen.getByRole("button", { name: /^Save$/ }));
    await waitFor(() => expect(api.saveProject).toHaveBeenCalledTimes(1));
    const saved = api.saveProject.mock.calls[0]![0] as StoryProject;
    expect(
      saved.chapters.find((chapter) => chapter.id === "ending")?.title,
    ).toBe("Latest ending");
    expect(saved.chapters).toHaveLength(action === "duplicate" ? 3 : 1);
  },
);
