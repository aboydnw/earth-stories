import { VisualizationProvenance } from "./VisualizationProvenance.js";
import { StoryMapHydrationBoundary } from "./StoryMapHydrationBoundary.js";
import { ChapterVisualContent } from "./ChapterVisualAccent.js";
import type { PublicationVisualAccent as VisualAccent } from "@earth-stories/story-schema";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import type {
  PublicationAsset,
  PublicationChapter,
} from "@earth-stories/story-schema";
import { prefersReducedMotion } from "./mapCamera.js";
import { MapChapter } from "./MapChapter.js";
import type { PublicationRuntimePolicy } from "./publicationRuntime.js";

type ScrollyChapter = Extract<PublicationChapter, { type: "scrolly" }>;

const sceneKey = (chapter: ScrollyChapter) =>
  [
    chapter.assetId,
    ...chapter.overlayAssetIds,
    ...[chapter.assetId, ...chapter.overlayAssetIds].map(
      (id) => chapter.layerOverrides?.[id]?.visible !== false,
    ),
  ].join("|");

export function ScrollytellingBlock({
  chapters,
  startIndex,
  assets,
  basemapStyle,
  runtimePolicy,
  snapshotMode = false,
  visualAccents = [],
  article = false,
}: {
  chapters: ScrollyChapter[];
  visualAccents?: VisualAccent[];
  startIndex: number;
  assets: Map<string, PublicationAsset>;
  basemapStyle: string;
  runtimePolicy: PublicationRuntimePolicy;
  snapshotMode?: boolean;
  article?: boolean;
}) {
  const [staticLayout, setStaticLayout] = useState(
    () =>
      typeof window !== "undefined" &&
      window.matchMedia?.(
        "(max-width: 840px), (prefers-reduced-motion: reduce)",
      ).matches === true,
  );
  useEffect(() => {
    const media = window.matchMedia?.(
      "(max-width: 840px), (prefers-reduced-motion: reduce)",
    );
    if (!media) return;
    const update = () => setStaticLayout(media.matches);
    media.addEventListener?.("change", update);
    update();
    return () => media.removeEventListener?.("change", update);
  }, []);
  const separateStops =
    article &&
    (staticLayout ||
      snapshotMode ||
      chapters.every((c) => c.overlayPosition === "below"));
  const hasAccents = chapters.some((chapter) =>
    visualAccents.some((accent) => accent.chapterId === chapter.id),
  );
  const [activeIndex, setActiveIndex] = useState(0);
  const [committedIndex, setCommittedIndex] = useState(0);
  const transitionToken = useMemo(
    () => ({ activeIndex, committedIndex }),
    [activeIndex, committedIndex],
  );
  const requestedTransition = useRef(transitionToken);
  const [readyScene, setReadyScene] = useState<typeof transitionToken | null>(
    null,
  );
  const [settledOutgoing, setSettledOutgoing] = useState<
    typeof transitionToken | null
  >(null);
  const [settledIncoming, setSettledIncoming] = useState<
    typeof transitionToken | null
  >(null);
  const [fading, setFading] = useState<string | null>(null);
  const stepsRef = useRef<HTMLDivElement>(null);
  const activeChapter = chapters[activeIndex] ?? chapters[0];
  const committedChapter = chapters[committedIndex] ?? chapters[0];
  const sameScene = sceneKey(committedChapter) === sceneKey(activeChapter);
  const visibleAsset = assets.get(committedChapter.assetId) ?? null;
  const visibleOverlayAssets = committedChapter.overlayAssetIds.flatMap(
    (id) => {
      const overlay = assets.get(id);
      return overlay ? [overlay] : [];
    },
  );
  const pendingAsset = sameScene
    ? null
    : (assets.get(activeChapter.assetId) ?? null);
  const pendingOverlayAssets = activeChapter.overlayAssetIds.flatMap((id) => {
    const overlay = assets.get(id);
    return overlay ? [overlay] : [];
  });
  requestedTransition.current = transitionToken;
  useEffect(() => {
    if (!sameScene && !pendingAsset) setCommittedIndex(activeIndex);
  }, [activeIndex, pendingAsset, sameScene]);

  const transitionKey = `${committedIndex}:${activeIndex}`;
  useEffect(() => {
    if (
      sameScene ||
      !pendingAsset ||
      readyScene !== transitionToken ||
      settledOutgoing !== transitionToken ||
      settledIncoming !== transitionToken
    )
      return;
    if (
      snapshotMode ||
      prefersReducedMotion() ||
      activeChapter.transition === "instant"
    ) {
      setCommittedIndex(activeIndex);
      return;
    }
    setFading(transitionKey);
    const timer = setTimeout(() => {
      if (requestedTransition.current === transitionToken)
        setCommittedIndex(activeIndex);
    }, 400);
    return () => {
      clearTimeout(timer);
      setFading(null);
    };
  }, [
    sameScene,
    pendingAsset,
    readyScene,
    settledOutgoing,
    settledIncoming,
    activeChapter,
    activeIndex,
    snapshotMode,
    transitionKey,
    transitionToken,
  ]);

  useEffect(() => {
    const steps = stepsRef.current?.querySelectorAll<HTMLElement>(
      "[data-scrolly-step]",
    );
    if (!steps?.length) return;
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
        if (!visible) return;
        setActiveIndex(
          Number((visible.target as HTMLElement).dataset.scrollyStep),
        );
      },
      { rootMargin: "-18% 0px -55%", threshold: [0.15, 0.35, 0.6] },
    );
    steps.forEach((step) => observer.observe(step));
    return () => observer.disconnect();
  }, [chapters, separateStops]);

  if (separateStops)
    return (
      <section
        className="story-scrolly-static"
        aria-label="Guided map story"
        data-layout-width={chapters[0]?.layout?.width}
      >
        <a
          className="story-interaction-skip"
          href={`#tour-end-${chapters[0]!.id}`}
        >
          Skip guided map
        </a>
        {chapters.map((chapter) => (
          <section
            className="story-scrolly-static__step story-chapter--scrolly"
            id={chapter.id}
            data-chapter-id={chapter.id}
            key={chapter.id}
          >
            <StoryMapHydrationBoundary
              eager={snapshotMode}
              fallback={
                <div className="story-map story-map--loading">
                  Preparing map…
                </div>
              }
            >
              <MapChapter
                timelineAssets={[...assets.values()]}
                chapter={{ ...chapter, transition: "instant" }}
                asset={assets.get(chapter.assetId) ?? null}
                overlayAssets={chapter.overlayAssetIds.flatMap((id) =>
                  assets.has(id) ? [assets.get(id)!] : [],
                )}
                basemapStyle={basemapStyle}
                runtimePolicy={runtimePolicy}
                controlled
                interactive={!snapshotMode}
                snapshotMode={snapshotMode}
              />
            </StoryMapHydrationBoundary>
            {chapter.caption && (
              <p className="story-visual-caption">{chapter.caption}</p>
            )}
            <div className="story-copy">
              <ChapterVisualContent
                assets={assets}
                accent={visualAccents.find((a) => a.chapterId === chapter.id)}
                snapshotMode={snapshotMode}
              >
                <h2>{chapter.title}</h2>
                <ReactMarkdown>{chapter.narrative}</ReactMarkdown>
                {!snapshotMode ? (
                  <VisualizationProvenance
                    scientificOnly={!chapter.rasterTimeline}
                    assets={[
                      ...new Set([
                        chapter.assetId,
                        ...chapter.overlayAssetIds,
                        ...(chapter.rasterTimeline?.frames.map(
                          (f) => f.assetId,
                        ) ?? []),
                      ]),
                    ].flatMap((id) =>
                      assets.has(id) ? [assets.get(id)!] : [],
                    )}
                  />
                ) : null}
              </ChapterVisualContent>
            </div>
          </section>
        ))}
        <span id={`tour-end-${chapters[0]!.id}`} tabIndex={-1} />
      </section>
    );
  return (
    <section
      className={`story-scrolly${hasAccents ? " story-scrolly--with-accents" : ""}`}
      aria-label="Guided map story"
      data-layout-width={chapters[0]?.layout?.width}
    >
      <a
        className="story-interaction-skip"
        href={`#tour-end-${chapters[0]!.id}`}
      >
        Skip guided map
      </a>
      <div className="story-scrolly__map">
        <Suspense
          fallback={
            <div className="story-map story-map--loading">Preparing map…</div>
          }
        >
          <div className="story-map-scenes">
            {[
              {
                key: sceneKey(committedChapter),
                index: committedIndex,
                pending: false,
                chapter: sameScene
                  ? activeChapter
                  : {
                      ...committedChapter,
                      camera: activeChapter.camera,
                      transition: activeChapter.transition,
                    },
                asset: visibleAsset,
                overlays: visibleOverlayAssets,
              },
              ...(!sameScene && pendingAsset
                ? [
                    {
                      key: sceneKey(activeChapter),
                      index: activeIndex,
                      pending: true,
                      chapter: activeChapter,
                      asset: pendingAsset,
                      overlays: pendingOverlayAssets,
                    },
                  ]
                : []),
            ].map((scene) => (
              <div
                className={`story-map-scene ${scene.pending ? `is-pending${fading === transitionKey ? " is-entering" : ""}` : "is-committed"}`}
                aria-hidden={scene.pending || undefined}
                key={scene.key}
              >
                <MapChapter
                  timelineAssets={[...assets.values()]}
                  chapter={scene.chapter}
                  asset={scene.asset}
                  overlayAssets={scene.overlays}
                  basemapStyle={basemapStyle}
                  runtimePolicy={runtimePolicy}
                  controlled
                  interactive={!snapshotMode && sameScene && !scene.pending}
                  snapshotMode={snapshotMode}
                  cameraNavigationKey={activeChapter.id}
                  onCameraSettled={() => {
                    if (requestedTransition.current !== transitionToken) return;
                    if (scene.pending) setSettledIncoming(transitionToken);
                    else setSettledOutgoing(transitionToken);
                  }}
                  onReady={
                    scene.pending
                      ? () => {
                          if (requestedTransition.current === transitionToken)
                            setReadyScene(transitionToken);
                        }
                      : undefined
                  }
                />
              </div>
            ))}
            {!sameScene && fading !== transitionKey ? (
              <div className="story-map__preparing" role="status">
                Preparing next chapter
              </div>
            ) : null}
          </div>
        </Suspense>
      </div>
      {activeChapter.caption && (
        <p className="story-visual-caption">{activeChapter.caption}</p>
      )}
      <div className="story-scrolly__steps" ref={stepsRef}>
        {chapters.map((chapter, index) => (
          <section
            className={`story-scrolly__step story-scrolly__step--${chapter.overlayPosition ?? "left"}${activeIndex === index ? " is-active" : ""}`}
            id={chapter.id}
            data-chapter-id={chapter.id}
            data-scrolly-step={index}
            key={chapter.id}
          >
            <div
              className={
                hasAccents ? "story-scrolly__panel" : "story-scrolly__card"
              }
            >
              <p className="story-folio">
                {String(startIndex + index + 1).padStart(2, "0")}
              </p>
              <div className="story-copy">
                <ChapterVisualContent
                  assets={assets}
                  accent={visualAccents.find((a) => a.chapterId === chapter.id)}
                  snapshotMode={snapshotMode}
                >
                  <h2>{chapter.title}</h2>
                  <ReactMarkdown>{chapter.narrative}</ReactMarkdown>
                  {!snapshotMode ? (
                    <VisualizationProvenance
                      scientificOnly={!chapter.rasterTimeline}
                      assets={[
                        ...new Set([
                          chapter.assetId,
                          ...chapter.overlayAssetIds,
                          ...(chapter.rasterTimeline?.frames.map(
                            (f) => f.assetId,
                          ) ?? []),
                        ]),
                      ].flatMap((id) =>
                        assets.has(id) ? [assets.get(id)!] : [],
                      )}
                    />
                  ) : null}
                </ChapterVisualContent>
              </div>
            </div>
          </section>
        ))}
      </div>
      <span id={`tour-end-${chapters[0]!.id}`} tabIndex={-1} />
    </section>
  );
}
