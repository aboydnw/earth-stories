// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import { EarthStoriesProvider } from "@earth-stories/ui";
import type { Camera, ProjectChapter } from "@earth-stories/story-schema";
import { GuidedStopsEditor } from "./GuidedStopsEditor";

afterEach(cleanup);
const camera: Camera = { center: [0, 0], zoom: 2, bearing: 0, pitch: 0 };
const chapters: ProjectChapter[] = ["one", "two"].map((id) => ({
  id,
  type: "scrolly",
  title: id,
  narrative: `Text ${id}`,
  sourceId: "data",
  camera,
}));

it("recaptures only the selected stop without mutating saved stop objects", async () => {
  const onChange = vi.fn();
  const nextCamera: Camera = { ...camera, center: [30, 20], zoom: 7 };
  render(
    <EarthStoriesProvider>
      <GuidedStopsEditor
        chapters={chapters}
        selectedId="two"
        camera={nextCamera}
        onChange={onChange}
        onSelect={vi.fn()}
      />
    </EarthStoriesProvider>,
  );
  await userEvent.click(
    screen.getByRole("button", { name: "Recapture selected stop" }),
  );
  const next = onChange.mock.lastCall![0];
  expect(next[0]).toEqual(chapters[0]);
  expect(next[1]).toMatchObject({
    id: "two",
    narrative: "Text two",
    camera: nextCamera,
  });
  expect(chapters[1]).toMatchObject({ camera });
});

it("selects the remaining neighbor when removing the active stop", async () => {
  const onChange = vi.fn(),
    onSelect = vi.fn();
  render(
    <EarthStoriesProvider>
      <GuidedStopsEditor
        chapters={chapters}
        selectedId="one"
        camera={camera}
        onChange={onChange}
        onSelect={onSelect}
      />
    </EarthStoriesProvider>,
  );
  await userEvent.click(screen.getByRole("button", { name: "Remove stop 1" }));
  expect(onChange).toHaveBeenCalledWith([chapters[1]]);
  expect(onSelect).toHaveBeenCalledWith("two");
});
