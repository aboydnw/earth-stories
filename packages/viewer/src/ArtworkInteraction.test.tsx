// @vitest-environment jsdom
import { useState } from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { compileProject } from "@earth-stories/publisher/compile";
import { makeArtworkProject } from "../../story-schema/src/test-fixtures/artwork.js";
import { FocusedChapterViewer } from "./FocusedChapterViewer.js";
import {
  ArtworkInteractionProvider,
  type ArtworkInteraction,
} from "./ArtworkInteraction.js";
afterEach(cleanup);
it("identifies the enclosing and nested artwork independently", () => {
  const manifest = compileProject(makeArtworkProject());
  function Harness() {
    const [selected, setSelected] =
      useState<ArtworkInteraction["target"]>(null);
    return (
      <ArtworkInteractionProvider
        value={{
          target: selected,
          layerIds: [],
          progress: null,
          onSelect: (target) => setSelected(target),
        }}
      >
        <output>{selected ? `${selected.kind}:${selected.id}` : "None"}</output>
        <FocusedChapterViewer manifest={manifest} chapterId="opening" />
      </ArtworkInteractionProvider>
    );
  }
  const { container } = render(<Harness />);
  const outer = container.querySelector(
    '[data-artwork-kind="sequence"] [data-layer-id="original-image"]',
  );
  expect(outer).not.toBeNull();
  fireEvent.pointerDown(outer!);
  expect(screen.getByText("sequence:fjord-sequence")).toBeTruthy();
  fireEvent.pointerDown(
    container.querySelector(
      '[data-artwork-kind="chapter"] [data-layer-id="old-shape"]',
    )!,
  );
  expect(screen.getByText("chapter:opening")).toBeTruthy();
});
it("does not add authoring handles or selection semantics to a reader", () => {
  const { container } = render(
    <FocusedChapterViewer
      manifest={compileProject(makeArtworkProject())}
      chapterId="opening"
    />,
  );
  expect(container.querySelector("[data-artwork-handle]")).toBeNull();
  expect(container.querySelector("[data-artwork-selected]")).toBeNull();
});
it.each([
  [2, 0, 0, 100, 200, 0.1, 0.1],
  [0.5, 0, 0, 100, 200, 0.4, 0.4],
  [1, 120, -40, 220, 160, 0.2, 0.2],
])(
  "normalizes pointer movement through the displayed SVG transform",
  async (scale, offsetX, offsetY, x, y, expectedX, expectedY) => {
    const { normalizedArtworkPoint } = await import("./ArtworkInteraction.js");
    expect(
      normalizedArtworkPoint(
        x,
        y,
        {
          a: 1 / scale,
          b: 0,
          c: 0,
          d: 1 / scale,
          e: -offsetX / scale,
          f: -offsetY / scale,
        },
        { width: 500, height: 1000 },
      ),
    ).toEqual({ x: expectedX, y: expectedY });
  },
);

it("excludes invisible foreground artwork from canvas hit testing while retaining object selection", () => {
  const project = makeArtworkProject();
  const scene = project.artworkScenes[0]!;
  const visible = scene.layers[0]!;
  scene.layers.push({
    ...structuredClone(visible),
    id: "hidden-front",
    name: "Hidden front",
    hidden: true,
  });
  const onSelect = vi.fn(),
    onGesture = vi.fn();
  const { container } = render(
    <ArtworkInteractionProvider
      value={{
        target: { kind: "chapter", id: "opening" },
        layerIds: ["hidden-front"],
        progress: 0,
        onSelect,
        onGesture,
      }}
    >
      <FocusedChapterViewer
        manifest={compileProject(project)}
        chapterId="opening"
      />
    </ArtworkInteractionProvider>,
  );
  const hidden = container.querySelector(
    '[data-artwork-kind="chapter"] [data-layer-id="hidden-front"]',
  )!;
  const shown = container.querySelector(
    `[data-artwork-kind="chapter"] [data-layer-id="${visible.id}"]`,
  )!;
  expect(hidden.getAttribute("pointer-events")).toBe("none");
  expect(shown.getAttribute("pointer-events")).not.toBe("none");
  expect(hidden.getAttribute("data-artwork-selected")).toBe("true");
  fireEvent.pointerDown(shown);
  expect(onSelect).toHaveBeenCalledWith(
    { kind: "chapter", id: "opening" },
    visible.id,
  );
  expect(onGesture).not.toHaveBeenCalled();
});
