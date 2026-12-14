// @vitest-environment jsdom
import { EarthStoriesProvider } from "@earth-stories/ui";
import type { ReactElement } from "react";

function render(ui: ReactElement) {
  return testingRender(ui, { wrapper: EarthStoriesProvider });
}

import {
  cleanup,
  render as testingRender,
  screen,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ProjectChapter } from "@earth-stories/story-schema";
import { ChapterRail } from "./ChapterRail";

afterEach(cleanup);

const chapters = [
  {
    id: "intro",
    type: "prose",
    title: "Introduction",
    narrative: "Opening",
  },
  {
    id: "map",
    type: "map",
    title: "Changing shoreline",
    narrative: "Read the coast",
    sourceId: "shore",
    overlaySourceIds: [],
    camera: {
      center: [0, 20],
      zoom: 1.5,
      bearing: 0,
      pitch: 0,
    },
  },
] satisfies ProjectChapter[];

describe("ChapterRail", () => {
  it("selects a chapter, requests its editor, and describes readiness without visible text", async () => {
    const user = userEvent.setup();
    const onSelectChapter = vi.fn();
    const onRequestRegion = vi.fn();

    render(
      <ChapterRail
        projectTitle="Coast story"
        chapters={chapters}
        activeChapterId="intro"
        mode="chapter"
        readiness={{
          map: {
            tone: "error",
            label: "Choose data",
            findings: [
              { message: "The selected source is missing." },
              { message: "Choose an existing source." },
            ],
          },
        }}
        onStory={() => undefined}
        onStoryData={() => undefined}
        onSelectChapter={onSelectChapter}
        onRequestRegion={onRequestRegion}
        onMove={() => undefined}
        onDuplicate={() => undefined}
        onDelete={() => undefined}
        addChapter={<button>Add chapter</button>}
      />,
    );

    const chapterLink = screen.getByRole("button", {
      name: /changing shoreline.*map$/i,
    });
    const badge = chapterLink.querySelector(".chapter-item__readiness");
    expect(badge?.getAttribute("data-tone")).toBe("error");
    expect(badge?.textContent).toBe("");
    expect(badge?.getAttribute("title")).toBe(
      "Choose data\nThe selected source is missing.\nChoose an existing source.",
    );

    const descriptionId = chapterLink.getAttribute("aria-describedby");
    expect(descriptionId).toBeTruthy();
    expect(document.getElementById(descriptionId!)?.textContent).toBe(
      "Choose data The selected source is missing. Choose an existing source.",
    );

    await user.click(chapterLink);

    expect(onSelectChapter).toHaveBeenCalledWith("map");
    expect(onRequestRegion).toHaveBeenCalledWith("edit");
  });

  it("keeps chapter actions labeled and protects the first and last positions", () => {
    render(
      <ChapterRail
        projectTitle="Coast story"
        chapters={chapters}
        activeChapterId="intro"
        mode="chapter"
        readiness={{
          map: { tone: "pending", label: "Add a layer before publishing" },
        }}
        onStory={() => undefined}
        onStoryData={() => undefined}
        onSelectChapter={() => undefined}
        onRequestRegion={() => undefined}
        onMove={() => undefined}
        onDuplicate={() => undefined}
        onDelete={() => undefined}
        addChapter={<button>Add chapter</button>}
      />,
    );

    const pending = screen.getByRole("button", {
      name: /changing shoreline.*map$/i,
    });
    expect(pending.querySelector("[data-tone=pending]")).toBeTruthy();
    expect(
      document.getElementById(pending.getAttribute("aria-describedby")!)
        ?.textContent,
    ).toBe("Add a layer before publishing");
    expect(
      (
        screen.getByRole("button", {
          name: "Move chapter up",
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(true);
    expect(
      screen.getByRole("button", { name: "Duplicate chapter" }),
    ).toBeTruthy();
    expect(screen.getByRole("button", { name: "Delete chapter" })).toBeTruthy();
  });
});
