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

it("preserves canvas state when switching compact editor tabs", () => {
  vi.stubGlobal("matchMedia", matchMedia(true));
  const props = {
    onRegionChange: vi.fn(),
    chapters: <span>Rail</span>,
    canvas: <input aria-label="Map state" defaultValue="kept" />,
    inspector: <span>Fields</span>,
  };
  const { rerender } = render(<EditorShell {...props} region="canvas" />);
  const canvas = screen.getByLabelText("Map state");
  rerender(<EditorShell {...props} region="edit" />);
  expect(canvas.closest("section")?.hidden).toBe(true);
  rerender(<EditorShell {...props} region="canvas" />);
  expect(screen.getByLabelText("Map state")).toBe(canvas);
  expect(screen.queryByRole("button", { name: "Expand map" })).toBeNull();
});
