// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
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

it("does not save an empty opacity as zero, but accepts an explicit zero", () => {
  const onChange = vi.fn();
  render(
    <EarthStoriesProvider>
      <MapLayerStyleEditor
        chapter={chapter}
        sources={sources}
        sourceUsage={{}}
        onChange={onChange}
        onEditSource={vi.fn()}
      />
    </EarthStoriesProvider>,
  );
  fireEvent.change(screen.getByLabelText("Places opacity"), {
    target: { value: "" },
  });
  expect(onChange).not.toHaveBeenCalled();
  fireEvent.change(screen.getByLabelText("Places opacity"), {
    target: { value: "0" },
  });
  expect(
    onChange.mock.lastCall?.[0].layerOverrides.data.presentation.opacity,
  ).toBe(0);
});
it.each(["map", "flyover"] as const)(
  "reorders overlays without changing the %s primary source",
  async (type) => {
    const onChange = vi.fn();
    const mapped =
      type === "map"
        ? chapter
        : {
            ...chapter,
            type: "flyover" as const,
            sourceId: null,
            keyframes: [],
            scrollLength: 200,
          };
    render(
      <EarthStoriesProvider>
        <MapLayerStyleEditor
          chapter={{ ...mapped, overlaySourceIds: ["a", "b"] }}
          sources={[
            ...sources,
            ...["a", "b"].map((id) => ({ ...sources[0]!, id, label: id })),
          ]}
          sourceUsage={{}}
          onChange={onChange}
          onEditSource={vi.fn()}
        />
      </EarthStoriesProvider>,
    );
    await userEvent.click(screen.getByRole("button", { name: "Move a up" }));
    expect(onChange.mock.lastCall?.[0].sourceId).toBe(mapped.sourceId);
    expect(onChange.mock.lastCall?.[0].overlaySourceIds).toEqual(["b", "a"]);
    expect(
      screen
        .getByRole("button", { name: "Move a down" })
        .hasAttribute("disabled"),
    ).toBe(true);
    if (type === "map")
      expect(
        screen
          .getByRole("button", { name: "Move Places up" })
          .hasAttribute("disabled"),
      ).toBe(true);
  },
);

it("preserves authored stroke while editing a local legend title", () => {
  const onChange = vi.fn();
  render(
    <EarthStoriesProvider>
      <MapLayerStyleEditor
        chapter={{
          ...chapter,
          layerOverrides: {
            data: { presentation: { strokeColor: "#123456" } },
          },
        }}
        sources={sources}
        sourceUsage={{}}
        onChange={onChange}
        onEditSource={vi.fn()}
      />
    </EarthStoriesProvider>,
  );
  expect(screen.queryByLabelText(/stroke/i)).toBeNull();
  fireEvent.change(screen.getByLabelText("Places legend title"), {
    target: { value: "Three counties" },
  });
  expect(onChange.mock.lastCall?.[0].layerOverrides.data.presentation).toEqual({
    strokeColor: "#123456",
    legendTitle: "Three counties",
  });
});

it("lets authors remove an unavailable overlay without losing other layers", async () => {
  const onChange = vi.fn();
  render(
    <EarthStoriesProvider>
      <MapLayerStyleEditor
        chapter={{
          ...chapter,
          overlaySourceIds: ["gone"],
          layerOverrides: { gone: { visible: false } },
        }}
        sources={sources}
        sourceUsage={{}}
        onChange={onChange}
        onEditSource={vi.fn()}
      />
    </EarthStoriesProvider>,
  );
  await userEvent.click(
    screen.getByRole("button", { name: "Remove unavailable layer" }),
  );
  expect(onChange.mock.lastCall?.[0]).toMatchObject({
    sourceId: "data",
    overlaySourceIds: [],
    layerOverrides: {},
  });
});

it("preserves the basemap-only flyover option", async () => {
  const onChange = vi.fn();
  render(
    <EarthStoriesProvider>
      <MapLayerStyleEditor
        chapter={{
          id: "flight",
          type: "flyover",
          title: "Flight",
          narrative: "",
          sourceId: "data",
          keyframes: [],
          scrollLength: 200,
          overlaySourceIds: ["overlay"],
        }}
        sources={sources}
        sourceUsage={{}}
        onChange={onChange}
        onEditSource={vi.fn()}
      />
    </EarthStoriesProvider>,
  );
  await userEvent.click(
    screen.getByRole("button", { name: "Use basemap only" }),
  );
  expect(onChange.mock.lastCall?.[0]).toMatchObject({
    sourceId: null,
    overlaySourceIds: ["overlay"],
  });
});
