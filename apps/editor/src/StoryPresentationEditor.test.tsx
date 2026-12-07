// @vitest-environment jsdom
import { EarthStoriesProvider } from "@earth-stories/ui";
import { useState } from "react";
import { render, screen, cleanup, fireEvent } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import {
  parseStoryProject,
  type StoryProject,
} from "@earth-stories/story-schema";
import { StoryPresentationEditor } from "./StoryPresentationEditor";
afterEach(cleanup);
const initial = () =>
  parseStoryProject({
    schema: "earth-stories/project/v4",
    id: "simple",
    metadata: {
      title: "A story",
      description: "",
      author: null,
      created: "2026-12-07T00:00:00Z",
      updated: "2026-12-07T00:00:00Z",
    },
    basemap: {
      id: "base",
      label: "Base",
      styleUrl: "https://example.com/style.json",
    },
    sources: [],
    chapters: [
      {
        id: "one",
        type: "prose",
        title: "First",
        narrative: "First passage.\n\nSecond passage.",
      },
      { id: "two", type: "prose", title: "Second", narrative: "Last passage." },
    ],
  });
it("keeps advanced controls optional and creates and removes a shared layout without changing content", () => {
  let last: StoryProject = initial();
  const original = last.chapters;
  function Harness() {
    const [p, setP] = useState(last);
    return (
      <StoryPresentationEditor
        project={p}
        onChange={(next) => {
          last = next;
          setP(next);
        }}
      />
    );
  }
  render(
    <EarthStoriesProvider>
      <Harness />
    </EarthStoriesProvider>,
  );
  expect(
    screen.queryByRole("button", { name: "Create shared visual" }),
  ).toBeNull();
  fireEvent.click(
    screen.getByRole("button", { name: "Advanced presentation" }),
  );
  fireEvent.click(screen.getByRole("button", { name: "Create shared visual" }));
  expect(last.presentation?.sections).toHaveLength(1);
  expect(last.chapters).toEqual(original);
  expect(
    last.presentation?.sections[0]?.steps.flatMap((s) => s.contentIds),
  ).toEqual(["one:text", "two:text"]);
  fireEvent.change(screen.getByLabelText("Layout"), {
    target: { value: "overlay" },
  });
  expect(last.presentation?.sections[0]?.layout).toBe("overlay");
  fireEvent.click(screen.getByRole("button", { name: "Use simple layout" }));
  expect(last.presentation).toBeUndefined();
  expect(last.chapters).toEqual(original);
});
it("lets an author choose appearance without creating an animation", () => {
  let last = initial();
  render(
    <EarthStoriesProvider>
      <StoryPresentationEditor
        project={last}
        onChange={(next) => {
          last = next;
        }}
      />
    </EarthStoriesProvider>,
  );
  fireEvent.change(screen.getByLabelText("Typography"), {
    target: { value: "system" },
  });
  expect(last.presentation?.design?.font).toBe("system");
  expect(last.presentation?.sections).toEqual([]);
  expect(last.chapters).toEqual(initial().chapters);
});
