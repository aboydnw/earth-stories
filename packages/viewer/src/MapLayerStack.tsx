import { layerStackAnchor } from "./mapLayerOrder.js";
import { useCallback, useMemo, useState, type ReactNode } from "react";
import type { Layer } from "@deck.gl/core";
import { LayerStackContext } from "./LayerStackContext.js";
import { StandaloneDeckOverlay } from "./DeckOverlay.js";

type Entry = {
  layers: Layer[];
  onAfterRender?: () => void;
  onError?: (message: string) => void;
};

/** One interleaved canvas lets raster and vector sources share the map's draw order. */
export function MapLayerStack({
  ids,
  children,
}: {
  ids: string[];
  children: ReactNode;
}) {
  const [entries, setEntries] = useState<Record<string, Entry>>({});
  const register = useCallback(
    (
      id: string,
      layers: Layer[],
      onAfterRender?: () => void,
      onError?: (message: string) => void,
    ) => {
      const entry = { layers, onAfterRender, onError };
      setEntries((current) => ({ ...current, [id]: entry }));
      return () =>
        setEntries((current) => {
          if (current[id] !== entry) return current;
          const next = { ...current };
          delete next[id];
          return next;
        });
    },
    [],
  );
  const context = useMemo(() => ({ register }), [register]);
  const layers = useMemo(
    () =>
      ids.flatMap((id) =>
        (entries[id]?.layers ?? []).map((layer) => {
          const props = {
            id: `${id}-deck-${layer.id}`,
            beforeId: layerStackAnchor(id),
          };
          return layer.clone(props);
        }),
      ),
    [ids.join("\0"), entries],
  );
  return (
    <LayerStackContext.Provider value={context}>
      {children}
      {layers.length > 0 && (
        <StandaloneDeckOverlay
          interleaved
          layers={layers}
          onAfterRender={() =>
            Object.values(entries).forEach((entry) => entry.onAfterRender?.())
          }
          onError={(message) =>
            Object.values(entries).forEach((entry) => entry.onError?.(message))
          }
        />
      )}
    </LayerStackContext.Provider>
  );
}
