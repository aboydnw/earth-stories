// @vitest-environment jsdom
import { cleanup, render, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { publicationAsset } from "./testFixtures.js";
const mocks = vi.hoisted(() => ({
  layer: vi.fn(),
  open: vi.fn(),
  texture: vi.fn(() => ({ destroy: vi.fn() })),
  map: { getZoom: () => 2, on: vi.fn(), off: vi.fn() },
}));
vi.mock("@developmentseed/deck.gl-zarr", () => ({
  ZarrLayer: class {
    constructor(props: unknown) {
      mocks.layer(props);
    }
  },
}));
vi.mock("@developmentseed/deck.gl-raster/gpu-modules", () => ({
  CreateTexture: {},
}));
vi.mock("./colormapTexture.js", () => ({
  Colormap: {},
  createColormapTexture: mocks.texture,
}));
vi.mock("./DeckOverlay.js", () => ({ DeckOverlay: () => null }));
vi.mock("react-map-gl/maplibre", () => ({
  useMap: () => ({ current: { getMap: () => mocks.map } }),
}));
vi.mock("./zarrNode.js", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./zarrNode.js")>()),
  openZarrVariable: mocks.open,
}));
import { ZarrOverlay } from "./ZarrOverlay.js";
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});
it("gives each year slice a separate tile cache, including nonconsecutive indices", async () => {
  mocks.open.mockResolvedValue({
    node: { path: "/1024x/variables" },
    dimensions: ["time", "band", "y", "x"],
  });
  const asset = publicationAsset({
    kind: "zarr",
    zarr: {
      variable: "variables",
      selection: { band: 1 },
      timeDimension: "time",
      timesteps: [
        { label: "First", index: 2 },
        { label: "Last", index: 7 },
      ],
      geozarr: {
        dimensions: ["y", "x"],
        transform: [1, 0, 0, 0, -1, 0],
        shape: [10, 10],
        crs: "EPSG:4326",
      },
    },
  });
  const onError = vi.fn();
  const view = render(
    <ZarrOverlay asset={asset} position={0} onError={onError} />,
  );
  await waitFor(() => expect(mocks.layer).toHaveBeenCalled());
  const first = mocks.layer.mock.lastCall![0];
  expect(first.maxRequests).toBe(6);
  expect(first.maxCacheByteSize).toBe(128 * 1024 * 1024);
  view.rerender(<ZarrOverlay asset={asset} position={1} onError={onError} />);
  const last = mocks.layer.mock.lastCall![0];
  expect(first.selection).toEqual({ band: 1, time: 2 });
  expect(last.selection).toEqual({ band: 1, time: 7 });
  expect(last.id).not.toBe(first.id);
  view.rerender(
    <ZarrOverlay
      asset={{
        ...asset,
        presentation: { ...asset.presentation, rescale: [0, 1] },
      }}
      position={1}
      onError={onError}
    />,
  );
  expect(mocks.layer.mock.lastCall![0].id).not.toBe(last.id);
  const rescaled = mocks.layer.mock.lastCall![0];
  view.rerender(
    <ZarrOverlay
      asset={{
        ...asset,
        presentation: {
          ...asset.presentation,
          rescale: [0, 1],
          colormapReversed: true,
        },
      }}
      position={1}
      onError={onError}
    />,
  );
  const recolored = mocks.layer.mock.lastCall![0];
  expect(recolored.id).toBe(rescaled.id);
  expect(recolored.updateTriggers.renderTile).not.toEqual(
    rescaled.updateTriggers.renderTile,
  );
  const cachedTile = { device: {}, texture: {} };
  const rendered = recolored.renderTile(cachedTile);
  expect(mocks.texture).toHaveBeenCalledWith(
    cachedTile.device,
    asset.presentation.colormap,
    true,
    { alphaRamp: true },
  );
  expect(rendered.renderPipeline[0].props.textureName).toBe(cachedTile.texture);
  recolored.renderTile(cachedTile);
  expect(mocks.texture).toHaveBeenCalledTimes(1);
});
