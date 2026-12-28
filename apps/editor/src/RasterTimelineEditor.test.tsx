// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { EarthStoriesProvider } from "@earth-stories/ui";
import {
  sourcePresentationSchema,
  defaultSourceProvenance,
  type ProjectSource,
  type ProjectChapter,
} from "@earth-stories/story-schema";
import { RasterTimelineEditor } from "./RasterTimelineEditor";
afterEach(cleanup);
it("creates explicitly labelled raster frames and offers authored swipe settings", async () => {
  const sources: ProjectSource[] = ["2019", "2025"].map((id) => ({
    id,
    label: id,
    kind: "cog",
    locator: `data/${id}.tif`,
    delivery: "included",
    attribution: null,
    sizeBytes: 1,
    provenance: defaultSourceProvenance,
    presentation: sourcePresentationSchema.parse({ rescale: [0, 100] }),
  }));
  const chapter: Extract<ProjectChapter, { type: "map" }> = {
    id: "map",
    type: "map",
    title: "",
    narrative: "",
    sourceId: "2019",
    camera: { center: [0, 0], zoom: 2, bearing: 0, pitch: 0 },
  };
  const onChange = vi.fn();
  const view = render(
    <EarthStoriesProvider>
      <RasterTimelineEditor
        chapter={chapter}
        sources={sources}
        onChange={onChange}
      />
    </EarthStoriesProvider>,
  );
  if (
    screen
      .getByRole("button", { name: /Raster timeline/ })
      .getAttribute("aria-expanded") === "false"
  )
    fireEvent.click(screen.getByRole("button", { name: /Raster timeline/ }));
  fireEvent.click(
    await screen.findByRole("button", { name: "Create timeline" }),
  );
  const next = onChange.mock.calls[0]![0];
  expect(
    next.rasterTimeline.frames.map((f: { label: string }) => f.label),
  ).toEqual(["2019", "2025"]);
  view.rerender(
    <EarthStoriesProvider>
      <RasterTimelineEditor
        chapter={next}
        sources={sources}
        onChange={onChange}
      />
    </EarthStoriesProvider>,
  );
  fireEvent.click(screen.getByLabelText("Start with swipe comparison"));
  expect(
    onChange.mock.calls.at(-1)![0].rasterTimeline.comparison.position,
  ).toBe(0.5);
});
