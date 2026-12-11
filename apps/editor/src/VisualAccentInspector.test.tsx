// @vitest-environment jsdom
import { cleanup, render, screen, fireEvent } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { EarthStoriesProvider } from "@earth-stories/ui";
import {
  artworkAccentSchema,
  reconcileVisualAccents,
} from "@earth-stories/story-schema";
import { VisualAccentInspector } from "./VisualAccentInspector";
afterEach(cleanup);
const accent = artworkAccentSchema.parse({
  id: "cloud",
  chapterId: "map",
  placement: "margin",
  alt: "Clouds",
  sceneId: "cloud-scene",
});
it("edits placement without saving an empty description and removes only the accent", () => {
  const change = vi.fn(),
    remove = vi.fn();
  render(
    <EarthStoriesProvider>
      <VisualAccentInspector
        accent={accent}
        onChange={change}
        onRemove={remove}
      />
    </EarthStoriesProvider>,
  );
  fireEvent.change(screen.getByLabelText(/Alternative description/), {
    target: { value: "" },
  });
  expect(change).not.toHaveBeenCalled();
  fireEvent.change(screen.getByLabelText("Artwork placement"), {
    target: { value: "trailing" },
  });
  expect(artworkAccentSchema.parse(change.mock.calls[0]![0])).toMatchObject({
    placement: "trailing",
    alt: "Clouds",
    chapterId: "map",
  });
  fireEvent.click(
    screen.getByRole("button", { name: "Remove companion artwork" }),
  );
  expect(remove).toHaveBeenCalledOnce();
});
it("retains art on reorder and removes orphaned chapter references", () => {
  expect(
    reconcileVisualAccents([{ id: "other" }, { id: "map" }], [accent]),
  ).toEqual([accent]);
  expect(reconcileVisualAccents([{ id: "other" }], [accent])).toEqual([]);
});
