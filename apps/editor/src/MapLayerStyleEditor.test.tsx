import { createDefaultSourceProvenance } from "@earth-stories/story-schema";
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
    screen.getByRole("button", { name: "Settings for Places" }),
  );
  await userEvent.click(
    screen.getByRole("button", { name: "Reset Places to shared defaults" }),
  );
  await userEvent.click(screen.getByRole("button", { name: "Save changes" }));
  expect(onChange.mock.lastCall?.[0].layerOverrides).toEqual({});
});

it("does not save an empty opacity as zero, but accepts an explicit zero", async () => {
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
  await userEvent.click(
    screen.getByRole("button", { name: "Settings for Places" }),
  );
  fireEvent.change(screen.getByLabelText("Places opacity"), {
    target: { value: "" },
  });
  expect(onChange).not.toHaveBeenCalled();
  fireEvent.change(screen.getByLabelText("Places opacity"), {
    target: { value: "0" },
  });
  expect(onChange).not.toHaveBeenCalled();
  await userEvent.click(screen.getByRole("button", { name: "Save changes" }));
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
    ).toBe(type === "flyover");
    if (type === "map")
      expect(
        screen
          .getByRole("button", { name: "Move Places up" })
          .hasAttribute("disabled"),
      ).toBe(false);
  },
);

it("preserves authored stroke while saving local style changes", async () => {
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
  await userEvent.click(
    screen.getByRole("button", { name: "Settings for Places" }),
  );
  expect(screen.queryByLabelText("Places legend title")).toBeNull();
  fireEvent.change(screen.getByLabelText("Places opacity"), {
    target: { value: "0.5" },
  });
  expect(onChange).not.toHaveBeenCalled();
  await userEvent.click(screen.getByRole("button", { name: "Save changes" }));
  expect(onChange.mock.lastCall?.[0].layerOverrides.data.presentation).toEqual({
    strokeColor: "#123456",
    opacity: 0.5,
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

it("discards settings on Cancel and Escape and reopens saved values", async () => {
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
  for (const dismissal of ["Cancel", "Escape"]) {
    await userEvent.click(
      screen.getByRole("button", { name: "Settings for Places" }),
    );
    const opacity = screen.getByLabelText("Places opacity") as HTMLInputElement;
    expect(opacity.value).not.toBe("0.2");
    fireEvent.change(opacity, { target: { value: "0.2" } });
    if (dismissal === "Cancel")
      await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
    else await userEvent.keyboard("{Escape}");
    expect(onChange).not.toHaveBeenCalled();
  }
});

it("removes the primary layer, promotes an overlay, then permits an empty map", async () => {
  const onChange = vi.fn();
  const view = render(
    <EarthStoriesProvider>
      <MapLayerStyleEditor
        chapter={{ ...chapter, overlaySourceIds: ["overlay"] }}
        sources={[
          ...sources,
          { ...sources[0]!, id: "overlay", label: "Overlay" },
        ]}
        sourceUsage={{}}
        onChange={onChange}
        onEditSource={vi.fn()}
      />
    </EarthStoriesProvider>,
  );
  await userEvent.click(screen.getByRole("button", { name: "Remove Places" }));
  expect(onChange.mock.lastCall?.[0]).toMatchObject({
    sourceId: "overlay",
    overlaySourceIds: [],
  });
  view.rerender(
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
  await userEvent.click(screen.getByRole("button", { name: "Remove Places" }));
  expect(onChange.mock.lastCall?.[0].sourceId).toBe("missing-map");
});

it("moves the bottom layer above an overlay and preserves visibility, legends, and camera", async () => {
  const onChange = vi.fn();
  const original = {
    ...chapter,
    overlaySourceIds: ["rain"],
    layerOverrides: { rain: { visible: false } },
  };
  const view = render(
    <EarthStoriesProvider>
      <MapLayerStyleEditor
        chapter={original}
        sources={[...sources, { ...sources[0]!, id: "rain", label: "Rain" }]}
        sourceUsage={{}}
        onChange={onChange}
        onEditSource={vi.fn()}
      />
    </EarthStoriesProvider>,
  );
  await userEvent.click(screen.getByRole("button", { name: "Move Places up" }));
  const moved = onChange.mock.lastCall![0];
  expect(moved).toMatchObject({
    sourceId: "rain",
    overlaySourceIds: ["data"],
    camera: chapter.camera,
    layerOverrides: {
      rain: { visible: false, presentation: { legendVisible: false } },
      data: { presentation: { legendVisible: true } },
    },
  });
  view.rerender(
    <EarthStoriesProvider>
      <MapLayerStyleEditor
        chapter={moved}
        sources={[...sources, { ...sources[0]!, id: "rain", label: "Rain" }]}
        sourceUsage={{}}
        onChange={onChange}
        onEditSource={vi.fn()}
      />
    </EarthStoriesProvider>,
  );
  expect(
    screen
      .getAllByRole("article")
      .map((item) => item.getAttribute("aria-label")),
  ).toEqual(["Places", "Rain"]);
  await userEvent.click(
    screen.getByRole("button", { name: "Move Places down" }),
  );
  expect(onChange.mock.lastCall![0]).toMatchObject({
    sourceId: "data",
    overlaySourceIds: ["rain"],
  });
});

it("stages shared edits with local overrides and discards both on cancel", async () => {
  const onChange = vi.fn(),
    onUpdateSource = vi.fn();
  const source = {
    ...sources[0]!,
    provenance: createDefaultSourceProvenance(),
    delivery: "included" as const,
  };
  render(
    <EarthStoriesProvider>
      <MapLayerStyleEditor
        chapter={chapter}
        sources={[source]}
        sourceUsage={{ data: 2 }}
        onChange={onChange}
        onUpdateSource={onUpdateSource}
        onEditSource={vi.fn()}
      />
    </EarthStoriesProvider>,
  );
  await userEvent.click(
    screen.getByRole("button", { name: "Settings for Places" }),
  );
  await userEvent.click(screen.getByText("Shared source defaults"));
  fireEvent.change(screen.getByRole("textbox", { name: "Source label" }), {
    target: { value: "Renamed" },
  });
  fireEvent.change(screen.getByLabelText("Places opacity"), {
    target: { value: "0.4" },
  });
  expect(onUpdateSource).not.toHaveBeenCalled();
  await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
  expect(onChange).not.toHaveBeenCalled();
  expect(onUpdateSource).not.toHaveBeenCalled();
  await userEvent.click(
    screen.getByRole("button", { name: "Settings for Places" }),
  );
  const details = screen
    .getByText("Shared source defaults")
    .closest("details")!;
  if (!details.open)
    await userEvent.click(screen.getByText("Shared source defaults"));
  expect(
    (screen.getByRole("textbox", { name: "Source label" }) as HTMLInputElement)
      .value,
  ).toBe("Places");
  fireEvent.change(screen.getByRole("textbox", { name: "Source label" }), {
    target: { value: "Renamed" },
  });
  fireEvent.change(screen.getByLabelText("Places opacity"), {
    target: { value: "0.4" },
  });
  await userEvent.click(screen.getByRole("button", { name: "Save changes" }));
  expect(onUpdateSource).toHaveBeenCalledWith(
    expect.objectContaining({ label: "Renamed" }),
  );
  expect(onChange).toHaveBeenCalledWith(
    expect.objectContaining({
      layerOverrides: { data: { presentation: { opacity: 0.4 } } },
    }),
  );
});
