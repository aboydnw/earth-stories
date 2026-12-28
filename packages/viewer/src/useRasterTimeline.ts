import { useCallback, useEffect, useState } from "react";
import type {
  PublishedRasterTimeline,
  PublicationAsset,
} from "@earth-stories/story-schema";
import type { SwipeRange } from "./SwipeExtension.js";
export function useRasterTimeline(
  timeline: PublishedRasterTimeline | undefined,
  assets: PublicationAsset[],
  primary: PublicationAsset | null,
  chapterId: string,
  snapshotMode = false,
) {
  const configKey =
    chapterId +
    String(snapshotMode) +
    JSON.stringify(timeline) +
    JSON.stringify(
      timeline?.frames.map((f) => [
        f.assetId,
        assets.find((a) => a.id === f.assetId)?.href ?? primary?.href,
      ]),
    );
  const initial = timeline?.comparison
    ? [timeline.comparison.leftFrameId, timeline.comparison.rightFrameId]
    : timeline
      ? [timeline.initialFrameId]
      : [];
  const [state, setState] = useState(() => ({
    key: configKey,
    requested: initial,
    displayed: [] as string[],
    ready: [] as string[],
    error: "",
    revision: 0,
    generations: {} as Record<string, number>,
  }));
  const [position, setPosition] = useState(
    timeline?.comparison?.position ?? 0.5,
  );
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const current =
    state.key === configKey
      ? state
      : {
          key: configKey,
          requested: initial,
          displayed: [],
          ready: [],
          error: "",
          revision: 0,
          generations: {} as Record<string, number>,
        };
  useEffect(() => {
    setState({
      key: configKey,
      requested: initial,
      displayed: [],
      ready: [],
      error: "",
      revision: 0,
      generations: {} as Record<string, number>,
    });
    setPlaying(false);
    setPosition(timeline?.comparison?.position ?? 0.5);
  }, [configKey]);
  const request = (ids: string[]) => {
    setPlaying(false);
    setState((s) => ({
      ...s,
      requested: ids,
      ready: s.ready.filter((id) => s.displayed.includes(id)),
      error: "",
    }));
  };
  const pending = current.requested.some((id) => !current.ready.includes(id));
  useEffect(() => {
    if (!pending && !current.error)
      setState((s) =>
        s.displayed.join() === s.requested.join()
          ? s
          : { ...s, displayed: s.requested },
      );
  }, [pending, current.requested.join(), current.error]);
  const frames = timeline?.frames ?? [];
  const index = Math.max(
    0,
    frames.findIndex((f) => f.id === current.requested[0]),
  );
  useEffect(() => {
    if (
      snapshotMode ||
      !playing ||
      pending ||
      current.error ||
      current.requested.length !== 1
    )
      return;
    const timer = setTimeout(
      () =>
        setState((s) => ({
          ...s,
          requested: [frames[(index + 1) % frames.length]!.id],
          ready: s.ready.filter((id) => s.displayed.includes(id)),
        })),
      1500 / speed,
    );
    return () => clearTimeout(timer);
  }, [
    playing,
    pending,
    current.error,
    current.requested.join(),
    index,
    speed,
    configKey,
  ]);
  useEffect(() => {
    if (current.error) setPlaying(false);
  }, [current.error]);
  useEffect(() => {
    const media = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    const visibility = () => {
      if (document.hidden) setPlaying(false);
    };
    document.addEventListener("visibilitychange", visibility);
    const pause = () => {
      if (media?.matches) setPlaying(false);
    };
    media?.addEventListener?.("change", pause);
    return () => {
      media?.removeEventListener?.("change", pause);
      document.removeEventListener("visibilitychange", visibility);
    };
  }, []);
  const rendered = [...new Set([...current.displayed, ...current.requested])];
  const entries = rendered.flatMap((id) => {
    const frame = frames.find((f) => f.id === id);
    const asset =
      assets.find((a) => a.id === frame?.assetId) ??
      (primary?.id === frame?.assetId ? primary : null);
    if (!asset || !primary) return [];
    const side = current.displayed.indexOf(id);
    const range: SwipeRange =
      side < 0
        ? [0, 0]
        : current.displayed.length === 1
          ? [0, 1]
          : side === 0
            ? [0, position]
            : [position, 1];
    return [
      {
        frameId: id,
        asset: { ...asset, presentation: primary.presentation },
        range,
        key: `${configKey}:${current.generations[id] ?? 0}:${id}`,
      },
    ];
  });
  const fail = useCallback(
    (message: string, assetId?: string) =>
      setState((s) =>
        s.key !== configKey ||
        s.revision !== current.revision ||
        (assetId &&
          !s.requested.some(
            (id) => frames.find((f) => f.id === id)?.assetId === assetId,
          ))
          ? s
          : { ...s, error: message },
      ),
    [configKey, current.revision],
  );
  const missing = current.requested.some(
    (id) => !entries.some((e) => e.frameId === id),
  );
  return {
    enabled: !!timeline,
    entries,
    frames,
    requested: current.requested,
    displayed: current.displayed,
    position,
    setPosition,
    playing,
    speed,
    setSpeed,
    index,
    pending,
    error: missing ? "A timeline raster is unavailable." : current.error,
    request,
    step: (offset: number) =>
      request([
        frames[Math.max(0, Math.min(frames.length - 1, index + offset))]!.id,
      ]),
    toggle: () => {
      if (!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches)
        setPlaying((p) => !p);
    },
    ready: (id: string) =>
      setState((s) =>
        s.key !== configKey ||
        s.revision !== current.revision ||
        s.ready.includes(id)
          ? s
          : { ...s, ready: [...s.ready, id] },
      ),
    fail,
    retry: () =>
      setState((s) => ({
        ...s,
        ready: s.ready.filter(
          (id) => s.displayed.includes(id) && !s.requested.includes(id),
        ),
        error: "",
        revision: s.revision + 1,
        generations: {
          ...s.generations,
          ...Object.fromEntries(
            s.requested.map((id) => [id, (s.generations[id] ?? 0) + 1]),
          ),
        },
      })),
  };
}
