import { useEffect, useMemo, useState } from "react";
import { ZarrLayer, type SliceInput } from "@developmentseed/deck.gl-zarr";
import { CreateTexture } from "@developmentseed/deck.gl-raster/gpu-modules";
import type { Texture } from "@luma.gl/core";
import * as zarr from "zarrita";
import { useMap } from "react-map-gl/maplibre";
import type { PublicationAsset } from "@earth-stories/story-schema";
import { Colormap, createColormapTexture } from "./colormapTexture.js";
import { DeckOverlay } from "./DeckOverlay.js";
import {
  completeZarrSelection,
  openZarrVariable,
  type OpenedZarrNode,
} from "./zarrNode.js";
import { timestepIndex } from "./temporal.js";

export function ZarrOverlay({
  asset,
  onError,
  onReady,
  position,
}: {
  asset: PublicationAsset;
  onError: (message: string) => void;
  onReady?: () => void;
  position: number;
}) {
  const maps = useMap();
  const [targetWidth, setTargetWidth] = useState(512);
  const [opened, setOpened] = useState<OpenedZarrNode | null>(null);
  useEffect(() => {
    const map = maps.current?.getMap();
    if (!map) return;
    const updateTarget = () => {
      const worldWidth =
        512 * 2 ** map.getZoom() * (window.devicePixelRatio || 1);
      setTargetWidth(Math.max(512, 2 ** Math.ceil(Math.log2(worldWidth))));
    };
    updateTarget();
    map.on("zoomend", updateTarget);
    return () => {
      map.off("zoomend", updateTarget);
    };
  }, [maps]);
  useEffect(() => {
    let active = true;
    setOpened(null);
    (async () => {
      try {
        const result = await openZarrVariable(
          asset.href,
          asset.zarr?.variable ?? "",
          targetWidth,
        );
        if (active) {
          setOpened(result);
          onReady?.();
        }
      } catch (cause) {
        if (active)
          onError(
            cause instanceof Error
              ? cause.message
              : "The Zarr store could not be opened.",
          );
      }
    })();
    return () => {
      active = false;
    };
  }, [asset.href, asset.zarr?.variable, onError, onReady, targetWidth]);
  const timeIndex = timestepIndex(position, asset.zarr?.timesteps.length ?? 0);
  const colormapTextures = useMemo(
    () => ({
      byDevice: new WeakMap<object, Texture>(),
      textures: new Set<Texture>(),
    }),
    [asset.presentation.colormap, asset.presentation.colormapReversed],
  );
  useEffect(
    () => () => {
      for (const texture of colormapTextures.textures) texture.destroy();
      colormapTextures.textures.clear();
    },
    [colormapTextures],
  );
  const layers = useMemo(() => {
    if (!opened || !asset.zarr) return [];
    const spatialDimensions =
      (opened.metadata?.["spatial:dimensions"] as string[] | undefined) ??
      asset.zarr.geozarr?.dimensions ??
      [];
    const timestep = asset.zarr.timesteps[timeIndex];
    const selection: Record<string, SliceInput> = completeZarrSelection(
      asset.zarr.selection,
      opened.dimensions ?? [],
      spatialDimensions,
      asset.zarr.timeDimension,
      timestep?.index ?? 0,
    );
    const [minimum, maximum] = asset.presentation.rescale ?? [0, 1];
    const range = maximum - minimum || 1;
    const fillValue = opened.fillValue;
    return [
      new ZarrLayer({
        // The raster dependency forwards renderTile triggers only to drawing,
        // not tile fetching. A new slice/level needs a fresh data cache.
        // Rescale also changes the normalized texture built in getTileData.
        id: `${asset.id}-zarr-${JSON.stringify([
          asset.href,
          opened.node.path,
          opened.variable,
          Object.entries(selection).sort(([a], [b]) => a.localeCompare(b)),
          asset.presentation.rescale,
        ])}`,
        node: opened.node,
        maxRequests: 6,
        maxCacheByteSize: 128 * 1024 * 1024,
        variable: opened.variable,
        selection,
        opacity: asset.presentation.opacity,
        updateTriggers: {
          renderTile: [
            asset.presentation.colormap,
            asset.presentation.colormapReversed,
          ],
        },
        metadata:
          opened.metadata ??
          (asset.zarr.geozarr
            ? {
                "spatial:dimensions": asset.zarr.geozarr.dimensions,
                "spatial:transform": asset.zarr.geozarr.transform,
                "spatial:shape": asset.zarr.geozarr.shape,
                "proj:code": asset.zarr.geozarr.crs,
              }
            : undefined),
        getTileData: async (array, options) => {
          try {
            // A small requested window can still decode a very large native chunk.
            const chunkCells = array.chunks.reduce(
              (total, size) => total * size,
              1,
            );
            if (
              !Number.isSafeInteger(chunkCells) ||
              chunkCells * 8 > 64 * 1024 * 1024 ||
              options.width * options.height > 4 * 1024 * 1024
            )
              throw new Error(
                "This Zarr chunk is too large for interactive viewing. Connect a rechunked store with smaller spatial chunks or overviews.",
              );
            const chunk = (await zarr.get(array, options.sliceSpec, {
              signal: options.signal,
            })) as {
              data: ArrayLike<number>;
            };
            options.signal?.throwIfAborted();
            const normalized = new Uint8Array(options.width * options.height);
            for (let index = 0; index < normalized.length; index += 1) {
              const value = Number(chunk.data[index]);
              normalized[index] =
                Number.isFinite(value) && value !== fillValue
                  ? 1 +
                    Math.round(
                      Math.max(
                        0,
                        Math.min(254, ((value - minimum) / range) * 254),
                      ),
                    )
                  : 0;
            }
            return {
              texture: options.device.createTexture({
                data: normalized,
                format: "r8unorm",
                width: options.width,
                height: options.height,
                sampler: {
                  minFilter: "linear",
                  magFilter: "linear",
                  addressModeU: "clamp-to-edge",
                  addressModeV: "clamp-to-edge",
                },
              }) as Texture,
              device: options.device,
              byteLength: normalized.byteLength,
              width: options.width,
              height: options.height,
            };
          } catch (cause) {
            if (options.signal?.aborted) throw cause;
            onError(
              cause instanceof Error
                ? cause.message
                : "The Zarr data could not be read.",
            );
            throw cause;
          }
        },
        renderTile: (data) => {
          let lutTexture = colormapTextures.byDevice.get(data.device as object);
          if (!lutTexture) {
            lutTexture = createColormapTexture(
              data.device,
              asset.presentation.colormap,
              asset.presentation.colormapReversed,
              { alphaRamp: true },
            );
            colormapTextures.byDevice.set(data.device as object, lutTexture);
            colormapTextures.textures.add(lutTexture);
          }

          return {
            renderPipeline: [
              { module: CreateTexture, props: { textureName: data.texture } },
              { module: Colormap, props: { colormapTexture: lutTexture } },
            ],
          };
        },
      }),
    ];
  }, [asset, colormapTextures, opened, onError, timeIndex]);
  return <DeckOverlay layers={layers} onError={onError} />;
}
