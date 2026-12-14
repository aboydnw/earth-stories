import { expect, it, vi } from "vitest";
import type { Map } from "maplibre-gl";
import { syncMapLayerOrder } from "./mapLayerOrder.js";
it("orders native and deck layers together after asynchronous loading and avoids idle loops", () => {
  let layers = [
    { id: "base" },
    { id: "deck-layer-group-before:earth-stories-layer-rain" },
    { id: "places-fill", source: "places" },
    { id: "places-line", source: "places" },
  ];
  const moveLayer = vi.fn((id: string) => {
    const layer = layers.find((layer) => layer.id === id)!;
    layers = [...layers.filter((layer) => layer.id !== id), layer];
  });
  const map = {
    getLayersOrder: () => layers.map((layer) => layer.id),
    getLayer: (id: string) => layers.find((layer) => layer.id === id),
    moveLayer,
  } as unknown as Map;
  syncMapLayerOrder(map, ["places", "rain"]);
  expect(layers.map((layer) => layer.id)).toEqual([
    "base",
    "places-fill",
    "places-line",
    "deck-layer-group-before:earth-stories-layer-rain",
  ]);
  moveLayer.mockClear();
  syncMapLayerOrder(map, ["places", "rain"]);
  expect(moveLayer).not.toHaveBeenCalled();
  syncMapLayerOrder(map, ["rain", "places"]);
  expect(layers.at(-1)?.id).toBe("places-line");
});
