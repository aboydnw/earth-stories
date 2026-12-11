import { useScenePlayback } from "./ScenePlayback.js";
import {
  useArtworkInteraction,
  sameArtworkTarget,
  normalizedArtworkPoint,
  type ArtworkGesture,
} from "./ArtworkInteraction.js";
import type { ArtworkTarget } from "@earth-stories/story-schema";
import { sceneViewport } from "@earth-stories/story-schema";
import { useId, useEffect, useRef, useState } from "react";
import type {
  PublicationScene,
  PublicationAsset,
} from "@earth-stories/story-schema";
import { sceneFrame } from "./sceneFrame.js";
import { paletteColor } from "./readerPalette.js";
export function SceneCanvas({
  scene,
  progress,
  alt,
  assets = new Map(),
  onImageError,
  className,
  immersive = false,
  target,
}: {
  scene: PublicationScene;
  progress: number;
  alt: string;
  assets?: Map<string, PublicationAsset>;
  onImageError?: (href: string) => void;
  className?: string;
  immersive?: boolean;
  target?: ArtworkTarget;
}) {
  const uid = useId().replace(/:/g, "");
  const interaction = useArtworkInteraction();
  const selected = sameArtworkTarget(interaction?.target ?? null, target);
  const playback = useScenePlayback(target);
  const frames = sceneFrame(
    scene,
    playback ??
      (selected && interaction?.progress !== null
        ? (interaction?.progress ?? progress)
        : progress),
  );
  const root = useRef<SVGSVGElement>(null);
  const gesture = useRef<{
    event: ArtworkGesture;
    pointerId: number;
    start: { x: number; y: number };
    inverse: DOMMatrix;
    width: number;
    emit: (gesture: ArtworkGesture) => void;
  } | null>(null);
  const beginGesture = (
    event: React.PointerEvent,
    layerId: string,
    resize = false,
  ) => {
    if (!interaction || !target) return;
    event.stopPropagation();
    const ids =
      selected && interaction.layerIds.includes(layerId)
        ? interaction.layerIds
        : [layerId];
    if (
      !ids.includes(layerId) ||
      !selected ||
      !interaction.layerIds.includes(layerId)
    )
      interaction.onSelect(target, layerId);
    const matrix = root.current?.getScreenCTM?.();
    if (!interaction.onGesture || !matrix || !Number.isFinite(event.clientX))
      return;
    event.preventDefault();
    const inverse = matrix.inverse(),
      start = normalizedArtworkPoint(
        event.clientX,
        event.clientY,
        inverse,
        scene,
      );
    const selectedFrames = scene.layers.flatMap((layer, i) =>
      ids.includes(layer.id)
        ? [{ x: frames[i]!.x, width: layer.width * frames[i]!.scale }]
        : [],
    );
    const width =
      Math.max(...selectedFrames.map((l) => l.x + l.width)) -
      Math.min(...selectedFrames.map((l) => l.x));
    const data: ArtworkGesture = {
      target,
      layerIds: ids,
      gestureId: crypto.randomUUID(),
      phase: "start",
      dx: 0,
      dy: 0,
      ...(resize ? { factor: 1 } : {}),
    };
    gesture.current = {
      event: data,
      pointerId: event.pointerId,
      start,
      inverse,
      width,
      emit: interaction.onGesture,
    };
    root.current?.setPointerCapture?.(event.pointerId);
    interaction.onGesture(data);
  };
  const moveGesture = (event: React.PointerEvent) => {
    const current = gesture.current;
    if (!current || current.pointerId !== event.pointerId) return;
    const point = normalizedArtworkPoint(
      event.clientX,
      event.clientY,
      current.inverse,
      scene,
    );
    const dx = point.x - current.start.x,
      dy = point.y - current.start.y;
    current.event = {
      ...current.event,
      phase: "change",
      dx,
      dy,
      ...(current.event.factor !== undefined
        ? { factor: Math.max(0.01, 1 + dx / Math.max(0.001, current.width)) }
        : {}),
    };
    current.emit(current.event);
  };
  const endGesture = (cancel: boolean) => {
    const current = gesture.current;
    if (!current) return;
    gesture.current = null;
    current.emit({ ...current.event, phase: cancel ? "cancel" : "end" });
    if (root.current?.hasPointerCapture?.(current.pointerId))
      root.current.releasePointerCapture(current.pointerId);
  };
  useEffect(
    () => () => {
      const current = gesture.current;
      if (current) {
        gesture.current = null;
        current.emit({ ...current.event, phase: "cancel" });
      }
    },
    [],
  );
  const [ratio, setRatio] = useState(scene.width / scene.height);
  useEffect(() => {
    const node = root.current;
    if (!node || !immersive) return;
    const update = () => {
      const r = node.getBoundingClientRect();
      if (r.width && r.height) setRatio(r.width / r.height);
    };
    const observer =
      typeof ResizeObserver === "undefined" ? null : new ResizeObserver(update);
    observer?.observe(node);
    window.addEventListener("resize", update);
    update();
    return () => {
      observer?.disconnect();
      window.removeEventListener("resize", update);
    };
  }, [immersive]);
  const view = immersive
    ? sceneViewport(scene, ratio)
    : { x: 0, y: 0, width: scene.width, height: scene.height };

  return (
    <svg
      ref={root}
      className={className ?? "story-illustration__canvas"}
      viewBox={`${view.x} ${view.y} ${view.width} ${view.height}`}
      style={interaction?.onGesture ? { touchAction: "none" } : undefined}
      role="img"
      aria-labelledby={`${uid}-title`}
      data-static-progress={scene.staticProgress}
      data-artwork-kind={target?.kind}
      data-artwork-id={target?.id}
      onPointerDown={
        interaction && target ? () => interaction.onSelect(target) : undefined
      }
      onPointerMove={interaction?.onGesture ? moveGesture : undefined}
      onPointerUp={interaction?.onGesture ? () => endGesture(false) : undefined}
      onPointerCancel={
        interaction?.onGesture ? () => endGesture(true) : undefined
      }
      onLostPointerCapture={
        interaction?.onGesture ? () => endGesture(true) : undefined
      }
    >
      <title id={`${uid}-title`}>{alt}</title>
      {scene.layers.map((layer, index) => {
        const frame = frames[index]!;
        const w = layer.width * scene.width,
          h = layer.height * scene.height;
        const clip = `${uid}-${index}`;
        return (
          <g
            key={layer.id}
            data-layer-id={layer.id}
            transform={`translate(${frame.x * scene.width} ${frame.y * scene.height}) scale(${frame.scale}) rotate(${frame.rotation ?? 0} ${w / 2} ${h / 2})`}
            opacity={frame.opacity}
            pointerEvents={frame.opacity === 0 ? "none" : undefined}
            data-artwork-selected={
              selected && interaction?.layerIds.includes(layer.id)
                ? "true"
                : undefined
            }
            onPointerDown={
              interaction && target
                ? (event) => beginGesture(event, layer.id)
                : undefined
            }
          >
            {selected && interaction?.layerIds.includes(layer.id) ? (
              <rect
                data-artwork-handle="outline"
                width={w}
                height={h}
                fill="none"
                stroke="currentColor"
                strokeWidth={2}
                vectorEffect="non-scaling-stroke"
                pointerEvents="none"
              />
            ) : null}
            <defs>
              <clipPath id={clip}>
                <rect width={w * frame.reveal} height={h} />
              </clipPath>
            </defs>
            <g clipPath={`url(#${clip})`}>
              {layer.maskPath ? (
                <defs>
                  <clipPath id={`${clip}-mask`}>
                    <path d={layer.maskPath} transform={`scale(${w} ${h})`} />
                  </clipPath>
                </defs>
              ) : null}
              <g clipPath={layer.maskPath ? `url(#${clip}-mask)` : undefined}>
                {layer.kind === "image" && assets.get(layer.assetId) ? (
                  <image
                    href={assets.get(layer.assetId)!.href}
                    onError={() =>
                      onImageError?.(assets.get(layer.assetId)!.href)
                    }
                    width={w}
                    height={h}
                    preserveAspectRatio="xMidYMid meet"
                  >
                    <title>{layer.alt}</title>
                  </image>
                ) : null}
                {layer.kind === "text" ? (
                  <text
                    x={0}
                    y={layer.fontSize * scene.width}
                    style={{ fontSize: layer.fontSize * scene.width }}
                    fill={paletteColor(layer.colorRole)}
                  >
                    {layer.text}
                  </text>
                ) : null}
                {layer.kind === "path" ? (
                  <path
                    d={layer.pathData}
                    transform={`scale(${w} ${h})`}
                    fill={
                      layer.fillRole ? paletteColor(layer.fillRole) : "none"
                    }
                    stroke={
                      layer.strokeRole ? paletteColor(layer.strokeRole) : "none"
                    }
                    strokeWidth={layer.strokeWidth}
                  />
                ) : null}
              </g>
            </g>
            {selected &&
            interaction?.layerIds.includes(layer.id) &&
            interaction.onGesture ? (
              <rect
                data-artwork-handle="resize"
                x={w - 6}
                y={h - 6}
                width={12}
                height={12}
                fill="currentColor"
                stroke="currentColor"
                vectorEffect="non-scaling-stroke"
                style={{ cursor: "nwse-resize" }}
                onPointerDown={(event) => beginGesture(event, layer.id, true)}
              />
            ) : null}
          </g>
        );
      })}
    </svg>
  );
}
