import { VisualizationProvenance } from "./VisualizationProvenance.js";
import { ChapterVisualContent } from "./ChapterVisualAccent.js";
import type { PublicationVisualAccent as VisualAccent } from "@earth-stories/story-schema";
import { IllustratedChapter } from "./IllustratedChapter.js";
import { lazy, Suspense, useState } from "react";
import ReactMarkdown from "react-markdown";
import type {
  Camera,
  PublicationAsset,
  PublicationChapter,
} from "@earth-stories/story-schema";
import { LEGACY_DEFAULT_CAMERA } from "@earth-stories/story-schema";
import { StoryMapHydrationBoundary } from "./StoryMapHydrationBoundary.js";
import { flyoverTrackHeight } from "./flyover.js";
import type { PublicationRuntimePolicy } from "./publicationRuntime.js";

const MapChapter = lazy(async () => ({
  default: (await import("./MapChapter.js")).MapChapter,
}));
const ChartChapter = lazy(async () => ({
  default: (await import("./ChartChapter.js")).ChartChapter,
}));
const FlyoverChapter = lazy(async () => ({
  default: (await import("./FlyoverChapter.js")).FlyoverChapter,
}));
const ImageLightbox = lazy(async () => ({
  default: (await import("./ImageLightbox.js")).ImageLightbox,
}));

function ImageFigure({
  src,
  alt,
  caption,
  enlargeable,
  scene = false,
}: {
  src: string;
  alt: string;
  caption: string;
  enlargeable: boolean;
  scene?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const image = <img src={src} alt={alt} />;
  return (
    <figure className={`story-image${scene ? " story-image--scene" : ""}`}>
      {enlargeable ? (
        <button
          type="button"
          className="story-image__open"
          onClick={() => setOpen(true)}
          aria-label={`Open ${alt || caption || "image"} full size`}
        >
          {image}
          {scene && <span>View illustration</span>}
        </button>
      ) : (
        image
      )}
      <figcaption>{caption}</figcaption>
      {open ? (
        <Suspense fallback={null}>
          <ImageLightbox
            src={src}
            alt={alt}
            caption={caption}
            onClose={() => setOpen(false)}
          />
        </Suspense>
      ) : null}
    </figure>
  );
}

export type ChapterComposition =
  "full-story" | "focused-preview" | "authoring-map" | "atlas";

export function usesLegacyAutomaticFit(camera: Camera) {
  return (
    camera.center[0] === LEGACY_DEFAULT_CAMERA.center[0] &&
    camera.center[1] === LEGACY_DEFAULT_CAMERA.center[1] &&
    camera.zoom === LEGACY_DEFAULT_CAMERA.zoom &&
    camera.bearing === LEGACY_DEFAULT_CAMERA.bearing &&
    camera.pitch === LEGACY_DEFAULT_CAMERA.pitch
  );
}

export function PublicationChapterRenderer({
  chapter,
  index = 0,
  assets,
  basemapStyle,
  runtimePolicy,
  snapshotMode = false,
  composition = "full-story",
  interactiveMap = false,
  fitRequestToken,
  commitAutoFit = false,
  onCameraChange,
  onFitAvailabilityChange,
  onFitCameraChange,
  cameraOverride,
  illustratedScene = false,
  visualAccent,
  mediaOnly = false,
}: {
  mediaOnly?: boolean;
  chapter: PublicationChapter;
  visualAccent?: VisualAccent;
  index?: number;
  assets: Map<string, PublicationAsset>;
  basemapStyle: string;
  runtimePolicy: PublicationRuntimePolicy;
  snapshotMode?: boolean;
  composition?: ChapterComposition;
  interactiveMap?: boolean;
  fitRequestToken?: string | number;
  commitAutoFit?: boolean;
  onCameraChange?: (camera: Camera) => void;
  onFitAvailabilityChange?: (available: boolean) => void;
  onFitCameraChange?: (camera: Camera) => void;
  cameraOverride?: Camera | null;
  illustratedScene?: boolean;
}) {
  const asset =
    "assetId" in chapter && chapter.assetId
      ? (assets.get(chapter.assetId) ?? null)
      : null;
  const overlayAssets =
    "overlayAssetIds" in chapter
      ? chapter.overlayAssetIds.flatMap((id) => {
          const overlay = assets.get(id);
          return overlay ? [overlay] : [];
        })
      : [];

  const focused =
    composition === "focused-preview" || composition === "authoring-map";
  const mapChapter = chapter.type === "map" || chapter.type === "scrolly";

  return (
    <section
      className={`story-chapter story-chapter--${chapter.type}${focused ? " story-chapter--focused" : ""}${visualAccent ? " story-chapter--has-accent" : ""}`}
      id={mediaOnly ? undefined : chapter.id}
      data-chapter-id={chapter.id}
      data-tour-position={
        focused && chapter.type === "scrolly"
          ? (chapter.overlayPosition ?? "left")
          : undefined
      }
      data-layout-width={
        composition === "atlas" ? undefined : chapter.layout?.width
      }
    >
      {!focused && !mediaOnly ? (
        <p className="story-folio">{String(index + 1).padStart(2, "0")}</p>
      ) : null}
      {!mediaOnly ? (
        <div
          className="story-copy"
          key={composition === "atlas" ? chapter.id : undefined}
        >
          <ChapterVisualContent
            assets={assets}
            accent={visualAccent}
            snapshotMode={snapshotMode || focused}
          >
            <h2 tabIndex={composition === "atlas" ? -1 : undefined}>
              {chapter.title}
            </h2>
            <ReactMarkdown>{chapter.narrative}</ReactMarkdown>
          </ChapterVisualContent>
        </div>
      ) : null}
      {chapter.type === "illustrated" ? (
        <IllustratedChapter
          chapter={chapter}
          assets={assets}
          snapshotMode={snapshotMode}
          focused={focused || composition === "atlas"}
        />
      ) : null}
      {mapChapter && asset ? (
        <StoryMapHydrationBoundary
          eager={snapshotMode || composition === "authoring-map"}
          fallback={
            <div className="story-map story-map--loading">Preparing map…</div>
          }
        >
          <Suspense
            fallback={
              <div className="story-map story-map--loading">Preparing map…</div>
            }
          >
            <MapChapter
              chapter={chapter}
              asset={asset}
              overlayAssets={overlayAssets}
              timelineAssets={[...assets.values()]}
              basemapStyle={basemapStyle}
              runtimePolicy={runtimePolicy}
              interactive={focused ? interactiveMap : true}
              scrollZoom={composition === "authoring-map"}
              followCamera={focused || composition === "atlas"}
              autoFit={commitAutoFit || usesLegacyAutomaticFit(chapter.camera)}
              commitAutoFit={commitAutoFit}
              fitRequestToken={fitRequestToken}
              snapshotMode={snapshotMode}
              onCameraChange={onCameraChange}
              onFitAvailabilityChange={onFitAvailabilityChange}
              onFitCameraChange={onFitCameraChange}
            />
          </Suspense>
        </StoryMapHydrationBoundary>
      ) : null}
      {chapter.type === "video" && runtimePolicy.offline ? (
        <div className="story-video story-video--offline" role="status">
          Video is unavailable offline.
        </div>
      ) : null}
      {chapter.type === "video" && !runtimePolicy.offline ? (
        <figure className="story-video">
          <iframe
            src={
              chapter.provider === "youtube"
                ? `https://www.youtube-nocookie.com/embed/${encodeURIComponent(chapter.videoId)}`
                : `https://player.vimeo.com/video/${encodeURIComponent(chapter.videoId)}`
            }
            title={chapter.title}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
          />
          <figcaption>
            <a href={chapter.originalUrl}>Open original video</a>
          </figcaption>
        </figure>
      ) : null}
      {chapter.type === "flyover" ? (
        <StoryMapHydrationBoundary
          eager={snapshotMode || composition === "authoring-map"}
          fallback={
            <div
              className="story-map story-map--loading story-map--flyover-placeholder"
              style={{
                minHeight: flyoverTrackHeight({
                  scrollLength: chapter.scrollLength,
                  keyframeCount: chapter.keyframes.length,
                }),
              }}
            >
              Preparing flyover…
            </div>
          }
        >
          <Suspense
            fallback={
              <div
                className="story-map story-map--loading story-map--flyover-placeholder"
                style={{
                  minHeight: flyoverTrackHeight({
                    scrollLength: chapter.scrollLength,
                    keyframeCount: chapter.keyframes.length,
                  }),
                }}
              >
                Preparing flyover…
              </div>
            }
          >
            <FlyoverChapter
              chapter={chapter}
              asset={asset}
              overlayAssets={overlayAssets}
              basemapStyle={basemapStyle}
              runtimePolicy={runtimePolicy}
              snapshotMode={snapshotMode}
              interactive={composition === "authoring-map" && interactiveMap}
              cameraOverride={cameraOverride}
              onCameraChange={onCameraChange}
            />
          </Suspense>
        </StoryMapHydrationBoundary>
      ) : null}
      {chapter.type === "image" && asset ? (
        <ImageFigure
          src={asset.href}
          alt={chapter.alt}
          caption={chapter.caption || asset.label}
          enlargeable={!snapshotMode}
          scene={illustratedScene}
        />
      ) : null}
      {chapter.type === "chart" && asset ? (
        <Suspense
          fallback={
            <div className="story-chart story-map--loading">
              Preparing chart…
            </div>
          }
        >
          <ChartChapter chapter={chapter} asset={asset} />
        </Suspense>
      ) : null}
      {(chapter.type === "map" ||
        chapter.type === "scrolly" ||
        chapter.type === "flyover") &&
        chapter.caption && (
          <p className="story-visual-caption">{chapter.caption}</p>
        )}
      {mapChapter && !snapshotMode ? (
        <VisualizationProvenance
          scientificOnly={!chapter.rasterTimeline}
          assets={[
            ...new Set([
              chapter.assetId,
              ...chapter.overlayAssetIds,
              ...(chapter.rasterTimeline?.frames.map((f) => f.assetId) ?? []),
            ]),
          ].flatMap((id) => (assets.has(id) ? [assets.get(id)!] : []))}
        />
      ) : null}
    </section>
  );
}
