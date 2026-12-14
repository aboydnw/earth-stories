// @vitest-environment jsdom
import { useState } from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { EarthStoriesProvider } from "@earth-stories/ui";
import {
  applyArtworkEdit,
  copyArtworkHere,
  reuseArtworkScene,
} from "@earth-stories/story-schema";
import { makeArtworkProject } from "../../../packages/story-schema/src/test-fixtures/artwork.js";
import { repairArtworkSelection } from "./artworkSelection";
import { ArtworkInspector } from "./ArtworkInspector";
afterEach(cleanup);
function Harness({ sharedScene = false }: { sharedScene?: boolean }) {
  const [project, setProject] = useState(() => {
    const project = makeArtworkProject();
    if (sharedScene) {
      project.chapters.push({ ...project.chapters[0]!, id: "closing" });
      project.visualSequences!.push({
        ...project.visualSequences![0]!,
        id: "shared-copy",
        steps: [{ chapterId: "closing", start: 0, end: 1 }],
      });
    }
    return project;
  });
  const [selection, setSelection] = useState(() =>
    repairArtworkSelection(project, "opening", null)!,
  );
  const [error, setError] = useState<string | null>(null);
  const [shared, setShared] = useState(false);
  const apply = (result: ReturnType<typeof applyArtworkEdit>) => {
    if (result.ok) {
      setProject(result.project);
      setError(null);
    } else setError(result.message);
  };
  return (
    <EarthStoriesProvider>
      <ArtworkInspector
        project={project}
        chapterId="opening"
        selection={selection}
        onSelect={setSelection}
        shared={shared}
        onSharedChange={setShared}
        error={error}
        onEdit={(edit) =>
          apply(applyArtworkEdit(project, selection.target, edit, shared))
        }
        onCopyHere={() =>
          apply(copyArtworkHere(project, selection.target, "copy"))
        }
        onReuse={(id) =>
          apply(reuseArtworkScene(project, selection.target, id))
        }
      />
      <output data-testid="project">{JSON.stringify(project)}</output>
    </EarthStoriesProvider>
  );
}
it("edits the chosen outer object and keeps preview changes out of the draft", () => {
  render(<Harness />);
  const before = screen.getByTestId("project").textContent;
  fireEvent.change(screen.getByLabelText("Preview motion"), {
    target: { value: "0.3" },
  });
  expect(screen.getByTestId("project").textContent).toBe(before);
  fireEvent.click(screen.getByRole("button", { name: "Select Fjord" }));
  fireEvent.change(screen.getByLabelText("Horizontal position"), {
    target: { value: "0.2" },
  });
  const after = JSON.parse(screen.getByTestId("project").textContent!);
  expect(after.artworkScenes[1].layers[0].x).toBe(0.2);
  expect(after.artworkScenes[0].layers[0].x).toBe(0);
});
it("keeps hidden objects available and explains locked edits", () => {
  render(<Harness />);
  fireEvent.click(screen.getByRole("button", { name: "Select Fjord" }));
  fireEvent.click(
    screen.getByRole("button", { name: "Hide selected objects" }),
  );
  expect(screen.getByRole("button", { name: "Select Fjord" })).toBeTruthy();
  expect(screen.getByText("Hidden")).toBeTruthy();
  fireEvent.click(
    screen.getByRole("button", { name: "Lock selected objects" }),
  );
  expect(
    (screen.getByLabelText("Horizontal position") as HTMLInputElement).disabled,
  ).toBe(true);
  fireEvent.click(
    screen.getByRole("button", { name: "Unlock selected objects" }),
  );
  expect(
    (screen.getByLabelText("Horizontal position") as HTMLInputElement).disabled,
  ).toBe(false);
});

it("uses clear action labels when starting and stopping shared editing", () => {
  render(<Harness sharedScene />);
  const start = screen.getByRole("button", { name: "Edit shared scene" });
  expect(start.hasAttribute("aria-pressed")).toBe(false);
  fireEvent.click(start);
  const stop = screen.getByRole("button", { name: "Stop shared editing" });
  expect(stop.hasAttribute("aria-pressed")).toBe(false);
  fireEvent.click(stop);
  expect(
    screen.getByRole("button", { name: "Edit shared scene" }),
  ).toBeTruthy();
});
