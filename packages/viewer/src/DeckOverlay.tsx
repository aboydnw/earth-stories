import { LayerStackContext, LayerAssetContext } from "./LayerStackContext.js";
import { useContext, useEffect, useMemo, useRef, useState } from "react";
import type { Layer } from "@deck.gl/core";
import { MapboxOverlay } from "@deck.gl/mapbox";
import { useMap } from "react-map-gl/maplibre";

export function DeckOverlay(props: {
  layers: Layer[];
  onAfterRender?: () => void;
  onError?: (message: string) => void;
}) {
  const stack = useContext(LayerStackContext);
  const id = useContext(LayerAssetContext);
  useEffect(() => {
    if (stack && id)
      return stack.register(
        id,
        props.layers,
        props.onAfterRender,
        props.onError,
      );
  }, [stack, id, props.layers, props.onAfterRender, props.onError]);
  return stack && id ? null : <StandaloneDeckOverlay {...props} />;
}

export function StandaloneDeckOverlay({
  layers,
  interleaved = false,
  onAfterRender,
  onError,
}: {
  layers: Layer[];
  interleaved?: boolean;
  onAfterRender?: () => void;
  onError?: (message: string) => void;
}) {
  const maps = useMap();
  const map = maps.current?.getMap();
  const attachedMap = useRef<typeof map>(undefined);
  const onAfterRenderRef = useRef(onAfterRender);
  onAfterRenderRef.current = onAfterRender;
  const onErrorRef = useRef(onError);
  onErrorRef.current = onError;
  const [attachmentRevision, setAttachmentRevision] = useState(0);
  const overlay = useMemo(
    () =>
      new MapboxOverlay({
        interleaved,
        layers,
        onAfterRender: () => onAfterRenderRef.current?.(),
        onError: (cause: Error) =>
          onErrorRef.current?.(
            cause instanceof Error
              ? cause.message
              : "The data layer could not be rendered.",
          ),
      }),
    [],
  );
  useEffect(() => {
    if (!map) return;
    const eventMap = map as {
      style?: unknown;
      loaded?: () => boolean;
      once?: (event: string, listener: () => void) => void;
      off?: (event: string, listener: () => void) => void;
      addControl: (control: MapboxOverlay) => void;
      hasControl: (control: MapboxOverlay) => boolean;
      removeControl: (control: MapboxOverlay) => void;
    };
    let attached = false;
    const ready = () => {
      if (attached || !eventMap.loaded?.() || !eventMap.style) return;
      eventMap.addControl(overlay);
      attached = true;
      attachedMap.current = map;
      setAttachmentRevision((revision) => revision + 1);
    };
    ready();
    if (!attached) {
      eventMap.once?.("load", ready);
      // A projection update can temporarily make loaded() false after load.
      eventMap.once?.("idle", ready);
    }
    return () => {
      attachedMap.current = undefined;
      eventMap.off?.("load", ready);
      eventMap.off?.("idle", ready);
      if (attached && eventMap.hasControl(overlay))
        eventMap.removeControl(overlay);
    };
  }, [map, overlay]);
  const appliedLayers = useRef(layers);
  useEffect(() => {
    if (
      !map ||
      attachedMap.current !== map ||
      !map.style ||
      appliedLayers.current === layers ||
      overlay.getCanvas() === null
    )
      return;
    overlay.setProps({ layers });
    appliedLayers.current = layers;
  }, [map, overlay, layers, attachmentRevision]);
  return null;
}
