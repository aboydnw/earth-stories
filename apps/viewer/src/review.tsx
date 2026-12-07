import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import {
  parsePublicationManifest,
  artworkTargetSchema,
  type PublicationManifest,
} from "@earth-stories/story-schema";
import {
  FocusedChapterViewer,
  StoryViewer,
  ScenePlaybackProvider,
} from "@earth-stories/viewer";
import "./viewer-app.css";
const root = createRoot(document.getElementById("root")!);
/** Inert until a private capture session supplies validated data. Never reads URLs or fetches a manifest. */
const host = window as unknown as {
  earthReview: { mount: (input: unknown) => Promise<void> };
};
host.earthReview = {
  async mount(input) {
    const v = input as {
      manifest: unknown;
      target: unknown;
      progress: number | null;
      chapterId: string;
      contentId?: string;
      overview?: boolean;
    };
    const manifest: PublicationManifest = parsePublicationManifest(v.manifest),
      target = artworkTargetSchema.parse(v.target);
    if (
      v.progress !== null &&
      (!Number.isFinite(v.progress) || v.progress < 0 || v.progress > 1)
    )
      throw Error("Invalid review progress.");
    if (!manifest.chapters.some((c) => c.id === v.chapterId))
      throw Error("Unknown review chapter.");
    flushSync(() =>
      root.render(
        <ScenePlaybackProvider
          value={v.progress === null ? null : { target, progress: v.progress }}
        >
          {v.overview ? (
            <StoryViewer manifest={manifest} snapshotMode />
          ) : (
            <FocusedChapterViewer
              manifest={manifest}
              chapterId={v.chapterId}
              snapshotMode
            />
          )}
        </ScenePlaybackProvider>,
      ),
    );
    await document.fonts.ready;
    await Promise.all([...document.images].map((i) => i.decode()));
    await Promise.all(
      [...document.querySelectorAll("svg image")].map(async (el) => {
        const image = new Image();
        image.src = el.getAttribute("href") ?? "";
        await image.decode();
      }),
    );
    await new Promise<void>((r) =>
      requestAnimationFrame(() => requestAnimationFrame(() => r())),
    );
    if (v.overview) {
      const content = v.contentId
        ? document.querySelector(
            `[data-content-id="${CSS.escape(v.contentId)}"]`,
          )
        : null;
      const element =
        content?.closest("[data-composition-step]") ??
        content ??
        document.getElementById(v.chapterId) ??
        document.querySelector(
          `[data-chapter-id="${CSS.escape(v.chapterId)}"]`,
        );
      element?.scrollIntoView({ block: "start" });
      await new Promise<void>((r) => requestAnimationFrame(() => r()));
    }
    const missing = [...document.querySelectorAll('[role="status"]')].some(
      (e) => e.textContent?.includes("Artwork unavailable"),
    );
    if (missing) throw Error("Artwork image did not load.");
  },
};
