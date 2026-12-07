// @vitest-environment jsdom
import {
  cleanup,
  render,
  screen,
  fireEvent,
  waitFor,
} from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { EarthStoriesProvider } from "@earth-stories/ui";
import { makeArtworkProject } from "../../../packages/story-schema/src/test-fixtures/artwork.js";
import { ArtworkRecovery } from "./ArtworkRecovery";
import * as api from "./api";
vi.mock("./api", () => ({
  artworkRevisions: vi.fn(),
  restoreArtworkPreview: vi.fn(),
}));
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});
it("previews restoration against the current draft and offers a copy after conflict", async () => {
  const project = makeArtworkProject(),
    onChange = vi.fn(),
    target = { kind: "chapter" as const, id: "opening" };
  vi.mocked(api.artworkRevisions).mockResolvedValue([
    {
      id: "a".repeat(32),
      targets: [target],
      chapterIds: ["opening"],
      previousSceneNames: ["Old artwork"],
    },
  ]);
  const previous = { ...project.artworkScenes[0]!, id: "previous-copy" };
  vi.mocked(api.restoreArtworkPreview).mockResolvedValue({
    kind: "copy-only",
    scene: previous,
    reason: "The artwork changed.",
  });
  render(
    <EarthStoriesProvider>
      <ArtworkRecovery
        project={project}
        target={target}
        chapterId="opening"
        onChange={onChange}
      />
    </EarthStoriesProvider>,
  );
  fireEvent.click(
    await screen.findByRole("button", { name: "Restore previous artwork" }),
  );
  fireEvent.click(
    await screen.findByRole("button", { name: "Add previous scene as a copy" }),
  );
  expect(api.restoreArtworkPreview).toHaveBeenCalledWith(
    project.id,
    "a".repeat(32),
    { expectedUpdated: project.metadata.updated, target, draft: project },
  );
  expect(onChange.mock.calls[0]![0].chapters).toEqual(project.chapters);
  expect(onChange.mock.calls[0]![0].artworkScenes.at(-1)).toEqual(previous);
});
it("ignores a restore response if the author edited while it was loading", async () => {
  const project = makeArtworkProject(),
    target = { kind: "chapter" as const, id: "opening" },
    onChange = vi.fn();
  vi.mocked(api.artworkRevisions).mockResolvedValue([
    {
      id: "a".repeat(32),
      targets: [target],
      chapterIds: ["opening"],
      previousSceneNames: ["Old artwork"],
    },
  ]);
  let finish!: (
    value: Awaited<ReturnType<typeof api.restoreArtworkPreview>>,
  ) => void;
  vi.mocked(api.restoreArtworkPreview).mockImplementation(
    () =>
      new Promise((resolve) => {
        finish = resolve;
      }),
  );
  const { rerender } = render(
    <EarthStoriesProvider>
      <ArtworkRecovery project={project} target={target} onChange={onChange} />
    </EarthStoriesProvider>,
  );
  fireEvent.click(
    await screen.findByRole("button", { name: "Restore previous artwork" }),
  );
  const edited = {
    ...project,
    metadata: { ...project.metadata, title: "Later title" },
  };
  rerender(
    <EarthStoriesProvider>
      <ArtworkRecovery project={edited} target={target} onChange={onChange} />
    </EarthStoriesProvider>,
  );
  finish({ kind: "restore", project });
  await waitFor(() =>
    expect(screen.queryByText("Checking previous artwork…")).toBeNull(),
  );
  expect(onChange).not.toHaveBeenCalled();
});
