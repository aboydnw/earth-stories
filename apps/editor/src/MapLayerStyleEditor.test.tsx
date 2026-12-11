// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import { EarthStoriesProvider } from "@earth-stories/ui";
import type {
  ProjectChapter,
  ProjectSource,
} from "@earth-stories/story-schema";
import { MapLayerStyleEditor } from "./MapLayerStyleEditor";
afterEach(cleanup);
const chapter: Extract<ProjectChapter, { type: "map" }> = {
  id: "map",
  type: "map",
  title: "Map",
  narrative: "",
  sourceId: "data",
  camera: { center: [0, 0], zoom: 2, bearing: 0, pitch: 0 },
};
const sources = [
  {
    id: "data",
    label: "Places",
    kind: "local-geojson",
    path: "places.geojson",
  },
] as ProjectSource[];
it("edits visibility locally and resets inheritance without editing a source", async () => {
  const onChange = vi.fn(),
    onEditSource = vi.fn();
  const view = render(
    <EarthStoriesProvider>
      <MapLayerStyleEditor
        chapter={chapter}
        sources={sources}
        sourceUsage={{ data: 2 }}
        onChange={onChange}
        onEditSource={onEditSource}
      />
    </EarthStoriesProvider>,
  );
  await userEvent.click(screen.getByLabelText("Show Places"));
  expect(onChange.mock.lastCall?.[0].layerOverrides).toEqual({
    data: { visible: false },
  });
  expect(onEditSource).not.toHaveBeenCalled();
  view.rerender(
    <EarthStoriesProvider>
      <MapLayerStyleEditor
        chapter={{ ...chapter, layerOverrides: { data: { visible: false } } }}
        sources={sources}
        sourceUsage={{ data: 2 }}
        onChange={onChange}
        onEditSource={onEditSource}
      />
    </EarthStoriesProvider>,
  );
  await userEvent.click(
    screen.getByRole("button", { name: "Reset Places to shared defaults" }),
  );
  expect(onChange.mock.lastCall?.[0].layerOverrides).toEqual({});
  expect(screen.getByText(/Used in 2 chapters/)).toBeTruthy();
});
