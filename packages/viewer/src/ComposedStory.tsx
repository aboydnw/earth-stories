import { ChapterVisualContent } from "./ChapterVisualAccent.js";
import {
  useEffect,
  lazy,
  Suspense,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import ReactMarkdown from "react-markdown";
import {
  publicationBasemapHref,
  type PublicationManifest,
  type PublicationPresentation,
  type PresentationSection,
} from "@earth-stories/story-schema";
import { PublicationChapterRenderer } from "./PublicationChapterRenderer.js";
import { SceneCanvas } from "./SceneCanvas.js";
import { readerPaletteStyle } from "./readerPalette.js";
import { publicationRuntimePolicy } from "./publicationRuntime.js";
import { VisualSequence } from "./VisualSequence.js";
import "./composition.css";
import { VisualizationProvenance } from "./VisualizationProvenance.js";
const ScrollytellingBlock = lazy(async () => ({
  default: (await import("./ScrollytellingBlock.js")).ScrollytellingBlock,
}));
type Block = PublicationPresentation["content"][number];
export function ComposedStory({
  manifest,
  snapshotMode = false,
  focusedChapterId,
}: {
  manifest: PublicationManifest;
  snapshotMode?: boolean;
  focusedChapterId?: string;
}) {
  const p = manifest.presentation!;
  const assets = useMemo(
    () => new Map(manifest.assets.map((a) => [a.id, a])),
    [manifest.assets],
  );
  const runtimePolicy = useMemo(
    () => publicationRuntimePolicy(manifest),
    [manifest],
  );
  const content = new Map(p.content.map((c) => [c.id, c]));
  const renderBlock = (id: string) => {
    const block = content.get(id);
    if (!block) return <p role="alert">This story item is unavailable.</p>;
    const chapter = manifest.chapters.find((c) => c.id === block.chapterId)!;
    const passages = p.content.filter(
      (c) => c.chapterId === chapter.id && c.kind === "text",
    );
    const firstText = passages[0]?.id === id;
    const accent = manifest.visualAccents?.find(
      (a) => a.chapterId === chapter.id,
    );
    const accentHere =
      accent?.placement === "trailing" ? passages.at(-1)?.id === id : firstText;
    if (block.kind === "text")
      return (
        <div
          key={id}
          className="composition-copy"
          id={firstText ? chapter.id : undefined}
          data-chapter-id={chapter.id}
          data-content-id={id}
        >
          <ChapterVisualContent
            accent={accentHere ? accent : undefined}
            assets={assets}
            snapshotMode={snapshotMode || Boolean(focusedChapterId)}
          >
            {firstText && chapter.title ? <h2>{chapter.title}</h2> : null}
            <ReactMarkdown>
              {chapter.narrative.slice(block.start, block.end)}
            </ReactMarkdown>
          </ChapterVisualContent>
        </div>
      );
    return (
      <div key={id} data-content-id={id}>
        <PublicationChapterRenderer
          key={id}
          chapter={chapter}
          assets={assets}
          basemapStyle={publicationBasemapHref(manifest.basemap)}
          runtimePolicy={runtimePolicy}
          snapshotMode={snapshotMode}
          mediaOnly
        />
      </div>
    );
  };
  const sectionStarts = new Map(
    p.sections.map((s) => [s.steps[0]!.contentIds[0]!, s]),
  );
  const covered = new Set(
    p.sections.flatMap((s) => s.steps.flatMap((step) => step.contentIds)),
  );
  const emitted = new Set<string>();
  const nodes = p.content.flatMap((block) => {
    if (emitted.has(block.id)) return [];
    const section = sectionStarts.get(block.id);
    if (section) {
      if (
        focusedChapterId &&
        !section.steps.some((s) =>
          s.contentIds.some(
            (id) => content.get(id)?.chapterId === focusedChapterId,
          ),
        )
      )
        return [];
      return [
        <ComposedSection
          key={section.id}
          section={section}
          presentation={p}
          assets={assets}
          renderBlock={renderBlock}
          snapshotMode={snapshotMode || Boolean(focusedChapterId)}
          focusedChapterId={focusedChapterId}
        />,
      ];
    }
    if (covered.has(block.id)) return [];
    if (focusedChapterId && block.chapterId !== focusedChapterId) return [];
    // Preserve an existing continuous illustration outside the newly composed scope.
    const sequence = manifest.visualSequences?.find(
      (s) =>
        s.steps[0]?.chapterId === block.chapterId &&
        s.steps.every((step) =>
          p.content
            .filter((b) => b.chapterId === step.chapterId)
            .every((b) => !covered.has(b.id)),
        ),
    );
    if (sequence) {
      const ids = new Set(sequence.steps.map((s) => s.chapterId));
      p.content
        .filter((b) => ids.has(b.chapterId))
        .forEach((b) => emitted.add(b.id));
      return [
        <VisualSequence
          key={sequence.id}
          sequence={sequence}
          chapters={manifest.chapters}
          assets={assets}
          snapshotMode={snapshotMode}
        />,
      ];
    }
    const startIndex = manifest.chapters.findIndex(
      (c) => c.id === block.chapterId,
    );
    const guided = [];
    for (const c of manifest.chapters.slice(startIndex)) {
      if (
        c.type !== "scrolly" ||
        p.content.some((b) => b.chapterId === c.id && covered.has(b.id)) ||
        (focusedChapterId && c.id !== focusedChapterId)
      )
        break;
      guided.push(c);
    }
    if (guided.length) {
      const chapterIds = new Set(guided.map((c) => c.id));
      p.content
        .filter((b) => chapterIds.has(b.chapterId))
        .forEach((b) => emitted.add(b.id));
      const evidence = [
        ...new Set(guided.flatMap((c) => [c.assetId, ...c.overlayAssetIds])),
      ].flatMap((id) => (assets.has(id) ? [assets.get(id)!] : []));
      return [
        <div key={`guided-${block.id}`}>
          <Suspense fallback={<p>Preparing guided map…</p>}>
            <ScrollytellingBlock
              article={manifest.publication.theme === "article"}
              chapters={guided}
              startIndex={startIndex}
              assets={assets}
              basemapStyle={publicationBasemapHref(manifest.basemap)}
              runtimePolicy={runtimePolicy}
              snapshotMode={snapshotMode}
              visualAccents={manifest.visualAccents}
            />
          </Suspense>
          <VisualizationProvenance assets={evidence} />
        </div>,
      ];
    }
    const siblings = p.content.filter((b) => b.chapterId === block.chapterId);
    if (siblings.every((b) => !covered.has(b.id))) {
      siblings.forEach((b) => emitted.add(b.id));
      const chapter = manifest.chapters.find((c) => c.id === block.chapterId)!;
      return [
        <PublicationChapterRenderer
          key={chapter.id}
          chapter={chapter}
          assets={assets}
          basemapStyle={publicationBasemapHref(manifest.basemap)}
          runtimePolicy={runtimePolicy}
          snapshotMode={snapshotMode}
          visualAccent={manifest.visualAccents?.find(
            (a) => a.chapterId === chapter.id,
          )}
        />,
      ];
    }
    return [renderBlock(block.id)];
  });
  const d = p.design;
  return (
    <article
      className={`story-composition composition-font-${d?.font ?? "serif"} composition-density-${d?.density ?? "comfortable"} composition-surface-${d?.surface ?? "plain"} composition-panel-${d?.panel ?? "solid"}`}
      style={
        {
          ...readerPaletteStyle(d?.palette),
          "--composition-text-width": `${d?.textWidth ?? 62}ch`,
        } as CSSProperties
      }
    >
      {nodes}
    </article>
  );
}
function ComposedSection({
  section,
  presentation,
  assets,
  renderBlock,
  snapshotMode,
  focusedChapterId,
}: {
  section: PresentationSection;
  presentation: PublicationPresentation;
  assets: Map<string, PublicationManifest["assets"][number]>;
  renderBlock: (id: string) => React.ReactNode;
  snapshotMode: boolean;
  focusedChapterId?: string;
}) {
  const root = useRef<HTMLElement>(null);
  const [settled, setSettled] = useState(false),
    [paused, setPaused] = useState(false);
  const [position, setPosition] = useState({
    index: 0,
    fraction: 1,
    progress: section.steps[0]!.sceneProgress,
  });
  useEffect(() => {
    const query = window.matchMedia?.(
      `(prefers-reduced-motion: reduce), print${section.mobileLayout === "stacked" ? ", (max-width: 760px)" : ""}`,
    );
    const update = () => setSettled(query?.matches ?? false);
    update();
    query?.addEventListener("change", update);
    return () => query?.removeEventListener("change", update);
  }, [section.mobileLayout]);
  const staticMode =
    snapshotMode || settled || paused || section.layout === "flow";
  useEffect(() => {
    const element = root.current;
    if (!element || staticMode) return;
    let parent = element.parentElement;
    while (parent && !/(auto|scroll)/.test(getComputedStyle(parent).overflowY))
      parent = parent.parentElement;
    const scrollport = parent,
      target = scrollport ?? window;
    let frame = 0;
    const update = () => {
      frame = 0;
      const bounds = element.getBoundingClientRect();
      if (
        bounds.bottom < (scrollport?.getBoundingClientRect().top ?? 0) ||
        bounds.top >
          (scrollport?.getBoundingClientRect().bottom ?? window.innerHeight)
      )
        return;
      const anchor =
        (scrollport?.getBoundingClientRect().top ?? 0) +
        (scrollport?.clientHeight ?? window.innerHeight) * 0.55;
      const steps = Array.from(
        element.querySelectorAll<HTMLElement>("[data-composition-step]"),
      );
      let index = 0,
        fraction = 0;
      steps.forEach((node, i) => {
        const r = node.getBoundingClientRect();
        if (anchor >= r.top) {
          index = i;
          fraction = Math.max(
            0,
            Math.min(1, (anchor - r.top) / Math.max(1, r.height)),
          );
        }
      });
      const end = section.steps[index]!.sceneProgress,
        start = section.steps[Math.max(0, index - 1)]!.sceneProgress;
      setPosition({
        index,
        fraction,
        progress:
          section.transition === "cut" ? end : start + (end - start) * fraction,
      });
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    target.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    const observer =
      typeof ResizeObserver === "undefined"
        ? null
        : new ResizeObserver(schedule);
    observer?.observe(element);
    update();
    return () => {
      target.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      observer?.disconnect();
      if (frame) cancelAnimationFrame(frame);
    };
  }, [section, staticMode]);
  const scene = presentation.scenes.find((s) => s.id === section.sceneId);
  const kind = (id: string) =>
    presentation.content.find((c) => c.id === id)?.kind;
  const frame = (progress: number) =>
    scene ? (
      <SceneCanvas
        target={{ kind: "section", id: section.id }}
        scene={scene.scene}
        assets={assets}
        progress={progress}
        alt={scene.name}
        className="composition-scene"
      />
    ) : null;
  const active = section.steps[position.index] ?? section.steps[0]!;
  const steps = focusedChapterId
    ? section.steps.filter((s) =>
        s.contentIds.some(
          (id) =>
            presentation.content.find((b) => b.id === id)?.chapterId ===
            focusedChapterId,
        ),
      )
    : section.steps;
  return (
    <section
      ref={root}
      className={`composition-section composition-layout-${section.layout} composition-transition-${section.transition}`}
      aria-label={section.name}
      data-composition-mode={staticMode ? "static" : "motion"}
    >
      {!snapshotMode && !settled && section.layout !== "flow" ? (
        <button
          type="button"
          aria-pressed={!paused}
          className="composition-motion"
          onClick={() => setPaused((v) => !v)}
        >
          {paused ? "Enable motion" : "Turn motion off"}
        </button>
      ) : null}
      {!staticMode ? (
        <div className="composition-stage">
          <div className="composition-background">
            {frame(position.progress)}
          </div>
          {active.mediaPlacement === "stage" ? (
            <div
              className="composition-stage-media"
              key={active.id}
              style={
                position.index > 0
                  ? section.transition === "fade"
                    ? { opacity: Math.min(1, position.fraction * 5) }
                    : section.transition === "reveal"
                      ? {
                          clipPath: `inset(0 ${(1 - Math.min(1, position.fraction * 5)) * 100}% 0 0)`,
                        }
                      : undefined
                  : undefined
              }
            >
              {active.contentIds
                .filter((id) => kind(id) === "media")
                .map(renderBlock)}
            </div>
          ) : null}
        </div>
      ) : null}
      <div className="composition-steps">
        {steps.map((step) => (
          <section
            key={step.id}
            data-composition-step
            className="composition-step"
          >
            {staticMode ? frame(step.sceneProgress) : null}
            {step.contentIds
              .filter(
                (id) =>
                  staticMode ||
                  step.mediaPlacement !== "stage" ||
                  kind(id) !== "media",
              )
              .map(renderBlock)}
          </section>
        ))}
      </div>
      {scene ? (
        <VisualizationProvenance
          assets={[
            ...new Set(
              scene.scene.layers.flatMap((l) =>
                l.kind === "image" ? [l.assetId] : [],
              ),
            ),
          ].flatMap((id) => (assets.has(id) ? [assets.get(id)!] : []))}
        />
      ) : null}
    </section>
  );
}
