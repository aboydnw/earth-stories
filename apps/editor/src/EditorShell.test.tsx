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
import { afterEach, describe, expect, it, vi } from "vitest";
import { EditorShell } from "./EditorShell";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function matchMedia(matches: boolean) {
  return vi.fn().mockReturnValue({
    matches,
    media: "(max-width: 960px)",
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  });
}

describe("EditorShell", () => {
  it("renders chapters, canvas, and editor in logical desktop order", () => {
    vi.stubGlobal("matchMedia", matchMedia(false));

    render(
      <EditorShell
        region="canvas"
        onRegionChange={() => undefined}
        chapters={<span>Chapter rail</span>}
        canvas={<span>Map canvas</span>}
        inspector={<span>Chapter fields</span>}
      />,
    );

    const panels = screen.getAllByRole("region");
    expect(panels.map((panel) => panel.textContent)).toEqual([
      "Chapter rail",
      "Map canvas",
      "Chapter fields",
    ]);
  });

  it("exposes only the active panel in compact mode", () => {
    vi.stubGlobal("matchMedia", matchMedia(true));

    render(
      <EditorShell
        region="canvas"
        onRegionChange={() => undefined}
        chapters={<span>Chapter rail</span>}
        canvas={<span>Map canvas</span>}
        inspector={<span>Chapter fields</span>}
      />,
    );

    expect(screen.getByText("Chapter rail").closest("section")?.hidden).toBe(
      true,
    );
    expect(screen.getByText("Map canvas")).toBeTruthy();
    expect(screen.getByText("Chapter fields").closest("section")?.hidden).toBe(
      true,
    );
    const panel = screen.getByRole("tabpanel");
    expect(panel.getAttribute("id")).toBe("editor-region-canvas");
    expect(panel.getAttribute("tabindex")).toBe("0");
  });
});

it("expands the map without remounting it and returns focus on Escape", async () => {
  vi.stubGlobal("matchMedia", matchMedia(false));
  const { default: userEvent } = await import("@testing-library/user-event");
  render(
    <EditorShell
      canExpandMap
      region="canvas"
      onRegionChange={() => {}}
      chapters={<span>Rail</span>}
      canvas={<input aria-label="Map state" defaultValue="kept" />}
      inspector={<span>Fields</span>}
    />,
  );
  const map = screen.getByLabelText("Map state");
  const trigger = screen.getByRole("button", { name: "Expand map" });
  await userEvent.click(trigger);
  expect(screen.getByLabelText("Map state")).toBe(map);
  await userEvent.keyboard("{Escape}");
  expect(document.activeElement).toBe(trigger);
  expect(screen.getByLabelText("Map state")).toBe(map);
});
