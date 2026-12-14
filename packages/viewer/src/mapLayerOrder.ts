import type { Map } from "maplibre-gl";

export const layerStackAnchor = (id: string) => `earth-stories-layer-${id}`;

export function syncMapLayerOrder(map: Map, ids: string[]) {
  // getStyle() omits custom layers, including interleaved deck layers.
  const layers = map.getLayersOrder().flatMap((id) => {
    const layer = map.getLayer(id);
    return layer ? [layer] : [];
  });
  const groups = ids.map((id) => {
    const anchor = layerStackAnchor(id);
    // deck.gl buckets interleaved layers by beforeId, not by individual layer ID.
    const group = layers
      .filter(
        (layer) =>
          ("source" in layer && layer.source === id) ||
          layer.id === `deck-layer-group-before:${anchor}`,
      )
      .map((layer) => layer.id);
    if (map.getLayer(anchor)) group.push(anchor);
    return group;
  });
  const ordered = groups.flat();
  const members = new Set(ordered);
  const current = layers
    .filter((layer) => members.has(layer.id))
    .map((layer) => layer.id);
  if (current.every((id, index) => id === ordered[index])) return;
  for (const id of ordered) map.moveLayer(id);
}
