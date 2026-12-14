// @vitest-environment jsdom
import { act, cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Layer } from "@deck.gl/core";

const mocks = vi.hoisted(() => ({
  constructor: vi.fn(),
  setProps: vi.fn(),
  nativeMap: {
    style: {} as unknown,
    loaded: vi.fn(() => true),
    once: vi.fn(),
    off: vi.fn(),
    addControl: vi.fn(),
    removeControl: vi.fn(),
    hasControl: vi.fn(() => true),
  },
}));

vi.mock("@deck.gl/mapbox", () => ({
  MapboxOverlay: class {
    constructor(props: unknown) {
      mocks.constructor(props);
    }
    getCanvas = () => document.createElement("canvas");
    setProps = mocks.setProps;
  },
}));

vi.mock("react-map-gl/maplibre", async () => {
  return {
    useMap: () => ({ current: { getMap: () => mocks.nativeMap } }),
  };
});

import { DeckOverlay } from "./DeckOverlay.js";

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  mocks.nativeMap.style = {};
  mocks.nativeMap.loaded.mockReturnValue(true);
});

describe("DeckOverlay", () => {
  it("supplies initial layers before map attachment and updates them later", () => {
    const first = [{ id: "first" }] as unknown as Layer[];
    const second = [{ id: "second" }] as unknown as Layer[];
    const view = render(<DeckOverlay layers={first} />);

    expect(mocks.constructor).toHaveBeenCalledWith(
      expect.objectContaining({
        interleaved: false,
        layers: first,
        onAfterRender: expect.any(Function),
      }),
    );
    expect(mocks.setProps).not.toHaveBeenCalled();

    view.rerender(<DeckOverlay layers={second} />);
    expect(mocks.setProps).toHaveBeenCalledWith({ layers: second });
  });

  it("applies the latest layers after a map that was not ready finishes loading", () => {
    mocks.nativeMap.style = undefined;
    mocks.nativeMap.loaded.mockReturnValue(false);
    const first = [{ id: "first" }] as unknown as Layer[];
    const second = [{ id: "second" }] as unknown as Layer[];
    const view = render(<DeckOverlay layers={first} />);

    view.rerender(<DeckOverlay layers={second} />);
    expect(mocks.setProps).not.toHaveBeenCalled();

    mocks.nativeMap.style = {};
    mocks.nativeMap.loaded.mockReturnValue(true);
    const load = mocks.nativeMap.once.mock.calls.find(
      ([event]) => event === "load",
    )?.[1] as (() => void) | undefined;
    act(() => load?.());

    expect(mocks.setProps).toHaveBeenCalledWith({ layers: second });
  });

  it("waits for a live style when loaded becomes true before projection exists", () => {
    mocks.nativeMap.style = undefined;
    mocks.nativeMap.loaded.mockReturnValue(true);
    const first = [{ id: "first" }] as unknown as Layer[];
    const second = [{ id: "second" }] as unknown as Layer[];
    const view = render(<DeckOverlay layers={first} />);

    mocks.setProps.mockClear();
    view.rerender(<DeckOverlay layers={second} />);
    expect(mocks.setProps).not.toHaveBeenCalled();

    mocks.nativeMap.style = {};
    const load = mocks.nativeMap.once.mock.calls.find(
      ([event]) => event === "load",
    )?.[1] as (() => void) | undefined;
    act(() => load?.());
    expect(mocks.setProps).toHaveBeenCalledWith({ layers: second });
  });

  it("attaches after a projection update settles even when the load event already fired", () => {
    mocks.nativeMap.loaded.mockReturnValue(false);
    const layers = [{ id: "projected" }] as unknown as Layer[];
    render(<DeckOverlay layers={layers} />);
    expect(mocks.nativeMap.addControl).not.toHaveBeenCalled();
    mocks.nativeMap.loaded.mockReturnValue(true);
    const idle = mocks.nativeMap.once.mock.calls.find(
      ([event]) => event === "idle",
    )?.[1] as (() => void) | undefined;
    act(() => idle?.());
    expect(mocks.nativeMap.addControl).toHaveBeenCalledOnce();
  });

  it("does not update layers after the map loses its live style", () => {
    const first = [{ id: "first" }] as unknown as Layer[];
    const second = [{ id: "second" }] as unknown as Layer[];
    const view = render(<DeckOverlay layers={first} />);
    mocks.nativeMap.style = null;
    view.rerender(<DeckOverlay layers={second} />);
    expect(mocks.setProps).not.toHaveBeenCalled();
  });

  it("reports rendered frames through the latest callback", () => {
    const firstCallback = vi.fn();
    const latestCallback = vi.fn();
    const layers = [{ id: "layer" }] as unknown as Layer[];
    const view = render(
      <DeckOverlay layers={layers} onAfterRender={firstCallback} />,
    );
    const props = mocks.constructor.mock.calls[0]?.[0] as {
      onAfterRender?: () => void;
    };

    props.onAfterRender?.();
    expect(firstCallback).toHaveBeenCalledOnce();

    view.rerender(
      <DeckOverlay layers={layers} onAfterRender={latestCallback} />,
    );
    props.onAfterRender?.();
    expect(latestCallback).toHaveBeenCalledOnce();
  });

  it("reports deck failures through the latest error callback", () => {
    const firstCallback = vi.fn();
    const latestCallback = vi.fn();
    const layers = [{ id: "layer" }] as unknown as Layer[];
    const view = render(
      <DeckOverlay layers={layers} onError={firstCallback} />,
    );
    const props = mocks.constructor.mock.calls[0]?.[0] as {
      onError?: (cause: Error) => void;
    };

    props.onError?.(new Error("Deck layer failed"));
    expect(firstCallback).toHaveBeenCalledWith("Deck layer failed");

    view.rerender(<DeckOverlay layers={layers} onError={latestCallback} />);
    props.onError?.(new Error("Updated deck failure"));
    expect(firstCallback).toHaveBeenCalledOnce();
    expect(latestCallback).toHaveBeenCalledWith("Updated deck failure");
  });
});

it("shares one interleaved overlay across sources and updates order without losing other sources", async () => {
  const { MapLayerStack } = await import("./MapLayerStack.js");
  const { LayerAssetContext } = await import("./LayerStackContext.js");
  const fakeLayer = (id: string): Layer =>
    ({
      id,
      clone: (props: { id: string; beforeId: string }) => props,
    }) as unknown as Layer;
  const a = [fakeLayer("a")],
    b = [fakeLayer("b")];
  const children = (
    <>
      <LayerAssetContext.Provider key="a" value="a">
        <DeckOverlay layers={a} />
      </LayerAssetContext.Provider>
      <LayerAssetContext.Provider key="b" value="b">
        <DeckOverlay layers={b} />
      </LayerAssetContext.Provider>
    </>
  );
  const view = render(
    <MapLayerStack ids={["a", "b"]}>{children}</MapLayerStack>,
  );
  expect(mocks.constructor).toHaveBeenCalledTimes(1);
  expect(mocks.constructor).toHaveBeenCalledWith(
    expect.objectContaining({
      interleaved: true,
      layers: [
        { id: "a-deck-a", beforeId: "earth-stories-layer-a" },
        { id: "b-deck-b", beforeId: "earth-stories-layer-b" },
      ],
    }),
  );
  view.rerender(<MapLayerStack ids={["b", "a"]}>{children}</MapLayerStack>);
  expect(mocks.setProps).toHaveBeenLastCalledWith({
    layers: [
      { id: "b-deck-b", beforeId: "earth-stories-layer-b" },
      { id: "a-deck-a", beforeId: "earth-stories-layer-a" },
    ],
  });
  view.rerender(
    <MapLayerStack ids={["b"]}>
      <>
        <LayerAssetContext.Provider key="b" value="b">
          <DeckOverlay layers={b} />
        </LayerAssetContext.Provider>
      </>
    </MapLayerStack>,
  );
  expect(mocks.setProps).toHaveBeenLastCalledWith({
    layers: [{ id: "b-deck-b", beforeId: "earth-stories-layer-b" }],
  });
  expect(mocks.nativeMap.removeControl).not.toHaveBeenCalled();
});
