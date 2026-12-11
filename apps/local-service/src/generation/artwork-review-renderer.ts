import {
  access,
  readFile,
  readdir,
  lstat,
  open,
  rename,
  rm,
} from "node:fs/promises";
import { constants } from "node:fs";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
async function loadImage(bytes: Buffer) {
  return (await import("@napi-rs/canvas")).loadImage(bytes);
}
import { compileProject } from "@earth-stories/publisher/compile";
import {
  contentForChapter,
  type StoryProject,
  listArtworkPlacements,
  resolveArtworkScene,
  artworkTargetKey,
  renderReceiptSchema,
  type GenerationCandidate,
  type ArtworkTarget,
  type RenderReceipt,
  type ReviewFrame,
} from "@earth-stories/story-schema";
import { openCaptureBrowser, chromeExecutable } from "../browser-capture.js";
import { digestBytes } from "./candidate.js";
import type { ArtworkContext } from "./artwork-tools.js";
export function overviewCaptureSamples(
  project: StoryProject,
  targets: ArtworkTarget[],
) {
  const placements = listArtworkPlacements(project),
    seen = new Set<string>();
  return targets.flatMap((target) => {
    const section =
      target.kind === "section"
        ? project.presentation?.sections.find((s) => s.id === target.id)
        : undefined;
    const chapters =
      target.kind === "design"
        ? project.chapters.map((c) => c.id)
        : (placements.find(
            (p) => artworkTargetKey(p.target) === artworkTargetKey(target),
          )?.chapterIds ?? []);
    const entries = project.chapters.flatMap((c) =>
      contentForChapter(
        c,
        project.contentBindings?.find((b) => b.chapterId === c.id),
      ).map((b) => ({ id: b.id, chapterId: c.id })),
    );
    const contentIds = section
      ? section.steps.map((s) => s.contentIds[0]!)
      : chapters.flatMap(
          (id) => entries.find((b) => b.chapterId === id)?.id ?? [],
        );
    return contentIds.flatMap((contentId) => {
      const block = entries.find((b) => b.id === contentId);
      if (!block || seen.has(contentId)) return [];
      seen.add(contentId);
      return [{ target, chapterId: block.chapterId, contentId }];
    });
  });
}
const origin = "https://earth-review.invalid";
export const reviewContentSecurityPolicy =
  "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'none'; worker-src 'none'; frame-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'";
export function reviewRequestAllowed(
  url: string,
  method: string,
  resourceType: string,
  paths: ReadonlySet<string>,
) {
  try {
    const u = new URL(url);
    return (
      method === "GET" &&
      u.origin === origin &&
      !u.username &&
      !u.password &&
      !u.search &&
      paths.has(u.pathname) &&
      (["Document", "Script", "Stylesheet", "Image", "Font"].includes(
        resourceType,
      ) ||
        u.pathname === "/favicon.ico") &&
      (resourceType !== "Document" || u.pathname === "/review.html")
    );
  } catch {
    return false;
  }
}
export const reviewSamples = [0, 0.25, 0.5, 0.75, 1];
export const reviewViews = {
  desktop: { width: 1440, height: 900 },
  mobile: { width: 390, height: 844 },
} as const;
export interface ArtworkReviewRenderer {
  capability(
    signal: AbortSignal,
  ): Promise<{ available: boolean; reason?: string }>;
  fingerprint(signal: AbortSignal): Promise<string>;
  render(
    input: {
      candidate: GenerationCandidate;
      targets: ArtworkTarget[];
      sourceContext: ArtworkContext;
      overview?: boolean;
    },
    signal: AbortSignal,
  ): Promise<RenderReceipt>;
  image(frame: ReviewFrame): Promise<string>;
}
async function regular(path: string, limit: number) {
  const f = await open(path, constants.O_RDONLY | constants.O_NOFOLLOW);
  try {
    const st = await f.stat();
    if (!st.isFile() || st.size > limit)
      throw Error("Review resource exceeds its limit.");
    return await f.readFile();
  } finally {
    await f.close();
  }
}
export function reviewArtifactStore(directory: string) {
  return {
    async write(bytes: Buffer) {
      if (
        bytes.length > 4 * 1024 * 1024 ||
        bytes.subarray(0, 8).toString("hex") !== "89504e470d0a1a0a"
      )
        throw Error("Review PNG exceeds its limit.");
      const image = await loadImage(bytes);
      if (image.width > 1400 || image.height > 1400)
        throw Error("Review image dimensions exceed the limit.");
      const digest = digestBytes(bytes),
        path = `previews/${digest}.png`,
        dest = join(directory, path);
      const { mkdir } = await import("node:fs/promises");
      await mkdir(join(directory, "previews"), {
        recursive: true,
        mode: 0o700,
      });
      if ((await lstat(join(directory, "previews"))).isSymbolicLink())
        throw Error("Invalid review storage.");
      const files = await readdir(join(directory, "previews"));
      let total = 0;
      for (const file of files) {
        const s = await lstat(join(directory, "previews", file));
        if (s.isSymbolicLink()) throw Error("Invalid review artifact.");
        total += s.size;
      }
      if (total + bytes.length > 256 * 1024 * 1024)
        throw Error("Review preview budget exhausted.");
      const tmp = join(directory, "previews", `.${randomUUID()}.tmp`),
        f = await open(tmp, "wx", 0o600);
      try {
        await f.writeFile(bytes);
        await f.sync();
      } finally {
        await f.close();
      }
      try {
        await rename(tmp, dest);
      } finally {
        await rm(tmp, { force: true });
      }
      return { path, artifactDigest: digest };
    },
    async read(frame: ReviewFrame) {
      if (frame.path !== `previews/${frame.artifactDigest}.png`)
        throw Error("Invalid review artifact path.");
      if ((await lstat(join(directory, "previews"))).isSymbolicLink())
        throw Error("Invalid review storage.");
      const b = await regular(join(directory, frame.path), 4 * 1024 * 1024);
      if (digestBytes(b) !== frame.artifactDigest)
        throw Error("Review artifact digest changed.");
      return b;
    },
  };
}
type ArtifactWriter = ReturnType<typeof reviewArtifactStore>;
export async function composeReviewSheet(
  items: { bytes: Buffer; label: string }[],
  columns: number,
) {
  const { createCanvas } = await import("@napi-rs/canvas");
  if (!items.length || columns < 1 || columns > items.length)
    throw Error("Invalid review sheet layout.");
  const first = await loadImage(items[0]!.bytes);
  const rows = Math.ceil(items.length / columns),
    width = Math.min(1400, first.width * columns),
    w = width / columns,
    height = Math.min(
      1400,
      Math.ceil(rows * ((first.height * w) / first.width + 26)),
    ),
    h = height / rows;
  const canvas = createCanvas(width, height),
    ctx = canvas.getContext("2d");
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, width, height);
  for (let i = 0; i < items.length; i++) {
    const item = items[i]!,
      img = await loadImage(item.bytes),
      x = (i % columns) * w,
      y = Math.floor(i / columns) * h,
      r = Math.min(w / img.width, (h - 26) / img.height);
    ctx.drawImage(
      img,
      x + (w - img.width * r) / 2,
      y + 26,
      img.width * r,
      img.height * r,
    );
    ctx.fillStyle = "#151515";
    ctx.font = "16px sans-serif";
    ctx.fillText(item.label.slice(0, 120), x + 5, y + 19, w - 10);
  }
  return canvas.encode("png");
}
/** Only exact bundled bytes and service-read image bytes enter this browser. */
export class BrowserArtworkReviewRenderer implements ArtworkReviewRenderer {
  constructor(
    readonly viewerDirectory: string,
    readonly assets: (
      candidate: GenerationCandidate,
      sourceId: string,
    ) => Promise<Buffer>,
    readonly artifacts: ArtifactWriter,
  ) {}
  private async bundle() {
    const files = new Map<string, Buffer>();
    files.set(
      "/favicon.ico",
      Buffer.from(
        "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aZf8AAAAASUVORK5CYII=",
        "base64",
      ),
    );
    files.set(
      "/review.html",
      await regular(join(this.viewerDirectory, "review.html"), 1024 * 1024),
    );
    for (const entry of await readdir(join(this.viewerDirectory, "assets"), {
      withFileTypes: true,
    })) {
      if (!entry.isFile() || !/^[-\w.]+\.(js|css|woff2?)$/.test(entry.name))
        continue;
      files.set(
        `/assets/${entry.name}`,
        await regular(
          join(this.viewerDirectory, "assets", entry.name),
          8 * 1024 * 1024,
        ),
      );
    }
    return files;
  }
  async capability(signal: AbortSignal) {
    try {
      signal.throwIfAborted();
      await access(chromeExecutable(), constants.X_OK);
      await import("@napi-rs/canvas");
      await this.bundle();
      const browser = await openCaptureBrowser(
        AbortSignal.any([signal, AbortSignal.timeout(10000)]),
      );
      await browser.cdp.send("Page.enable");
      await browser.close();
      return { available: true };
    } catch {
      signal.throwIfAborted();
      return {
        available: false,
        reason:
          "Artwork preview capture needs local Chrome and the built review viewer. Set CHROME_PATH to an installed Chrome executable and rebuild the viewer. No browser is downloaded automatically.",
      };
    }
  }
  async fingerprint(signal: AbortSignal) {
    signal.throwIfAborted();
    const bundle = await this.bundle();
    return digestBytes(
      [...bundle]
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([p, b]) => `${p}:${digestBytes(b)}`)
        .join("\n") +
        "review-capture-v1" +
        BrowserArtworkReviewRenderer.prototype.render.toString() +
        composeReviewSheet.toString() +
        JSON.stringify({
          reviewSamples,
          reviewViews,
          reviewContentSecurityPolicy,
        }),
    );
  }
  async image(frame: ReviewFrame) {
    return `data:image/png;base64,${(await this.artifacts.read(frame)).toString("base64")}`;
  }
  async render(
    input: {
      candidate: GenerationCandidate;
      targets: ArtworkTarget[];
      sourceContext: ArtworkContext;
      overview?: boolean;
    },
    callerSignal: AbortSignal,
  ): Promise<RenderReceipt> {
    const signal = AbortSignal.any([callerSignal, AbortSignal.timeout(120000)]);
    signal.throwIfAborted();
    if (!input.targets.length || input.targets.length > 36)
      throw Error("Review target limit exceeded.");
    const files = await this.bundle(),
      rendererDigest = await this.fingerprint(signal),
      manifest = compileProject(input.candidate.project),
      placements = [
        ...listArtworkPlacements(input.candidate.project),
        {
          target: { kind: "design" as const, id: "story" },
          sceneId: "",
          chapterIds: input.candidate.project.chapters.map((c) => c.id),
          alt: "Story appearance",
          caption: "",
        },
      ];
    const targets = [...input.targets].sort((a, b) => {
      const ap = placements.find(
          (p) => artworkTargetKey(p.target) === artworkTargetKey(a),
        ),
        bp = placements.find(
          (p) => artworkTargetKey(p.target) === artworkTargetKey(b),
        );
      return (
        input.candidate.project.chapters.findIndex(
          (c) => c.id === ap?.chapterIds[0],
        ) -
        input.candidate.project.chapters.findIndex(
          (c) => c.id === bp?.chapterIds[0],
        )
      );
    });
    const receipt: RenderReceipt = {
      targets,
      candidateDigest: input.candidate.digest,
      rendererDigest,
      sceneDigests: {},
      frames: [],
      unavailable: [],
    };
    for (const target of targets) {
      if (target.kind === "design") continue;
      const scene = resolveArtworkScene(input.candidate.project, target);
      receipt.sceneDigests[scene.id] = digestBytes(JSON.stringify(scene));
    }
    // Local image sources are read by the service; all other data remain unavailable in this capture.
    for (const asset of manifest.assets) {
      const source = input.candidate.project.sources.find(
        (s) => s.id === asset.id,
      );
      if (source?.kind === "image") {
        const bytes = await this.assets(input.candidate, source.id),
          staged = input.candidate.assets.find((a) => a.id === source.id);
        if (staged && digestBytes(bytes) !== staged.digest)
          throw Error("Review asset digest changed.");
        await loadImage(bytes);
        const path = `/images/${digestBytes(bytes)}.png`;
        files.set(path, bytes);
        asset.href = origin + path;
      }
    }
    for (const target of targets) {
      const p = placements.find(
        (p) => artworkTargetKey(p.target) === artworkTargetKey(target),
      );
      if (!p) throw Error("Unknown review placement.");
      if (
        input.candidate.project.chapters.some(
          (c) =>
            p.chapterIds.includes(c.id) &&
            !["prose", "illustrated"].includes(c.type),
        )
      )
        receipt.unavailable.push({
          target,
          reason:
            "Measured interactive media are unavailable in isolated artwork capture; their live data was not inspected.",
        });
    }
    const writer = this.artifacts;
    const browser = await openCaptureBrowser(signal),
      cdp = browser.cdp;
    let blocked = 0;
    const pending = new Set<Promise<void>>();
    try {
      await cdp.send("Page.enable");
      await cdp.send("Network.enable");
      await cdp.send("Network.setBypassServiceWorker", { bypass: true });
      await cdp.send("Browser.setDownloadBehavior", { behavior: "deny" });
      cdp.onRequest = (params) => {
        const work = (async () => {
          try {
            const u = new URL(params.request.url),
              b = files.get(u.pathname);
            if (
              !b ||
              !reviewRequestAllowed(
                params.request.url,
                params.request.method,
                params.resourceType,
                new Set(files.keys()),
              )
            )
              throw Error("Unauthorized review request.");
            const type = u.pathname.endsWith(".html")
              ? "text/html"
              : u.pathname.endsWith(".js")
                ? "text/javascript"
                : u.pathname.endsWith(".css")
                  ? "text/css"
                  : u.pathname.endsWith(".png")
                    ? "image/png"
                    : "font/woff2";
            await cdp.send("Fetch.fulfillRequest", {
              requestId: params.requestId,
              responseCode: 200,
              responseHeaders: [
                { name: "Content-Type", value: type },
                { name: "Cache-Control", value: "no-store" },
                {
                  name: "Content-Security-Policy",
                  value: reviewContentSecurityPolicy,
                },
              ],
              body: b.toString("base64"),
            });
          } catch {
            blocked++;
            await cdp
              .send("Fetch.failRequest", {
                requestId: params.requestId,
                errorReason: "BlockedByClient",
              })
              .catch(() => {});
          }
        })();
        pending.add(work);
        void work.finally(() => pending.delete(work));
      };
      await cdp.send("Fetch.enable", {
        patterns: [{ urlPattern: "*", requestStage: "Request" }],
      });
      await cdp.send("Page.navigate", { url: origin + "/review.html" });
      const evaluate = async (expression: string) => {
        const result = await cdp.send("Runtime.evaluate", {
          expression,
          awaitPromise: true,
          returnByValue: true,
        });
        if (result.exceptionDetails)
          throw Error("Shared viewer review capture failed.");
        return result.result.value;
      };
      for (let i = 0; !(await evaluate("!!window.earthReview")); i++) {
        signal.throwIfAborted();
        if (i > 100) throw Error("Review viewer did not start.");
        await new Promise((r) => setTimeout(r, 50));
      }
      for (const [view, size] of Object.entries(reviewViews) as [
        "desktop" | "mobile",
        { width: number; height: number },
      ][]) {
        await cdp.send("Emulation.setDeviceMetricsOverride", {
          ...size,
          deviceScaleFactor: 1,
          mobile: false,
        });
        const overviews: { bytes: Buffer; label: string }[] = [];
        const samples = input.overview
          ? overviewCaptureSamples(input.candidate.project, targets)
          : targets.map((target) => ({
              target,
              chapterId: placements.find(
                (p) => artworkTargetKey(p.target) === artworkTargetKey(target),
              )!.chapterIds[0]!,
              contentId: undefined,
            }));
        if (input.overview && samples.length > 24)
          receipt.unavailable.push({
            target: targets[0]!,
            reason: `${samples.length - 24} later passage views exceed the bounded review budget and were not inspected.`,
          });
        for (const { target, chapterId, contentId } of input.overview
          ? samples.slice(0, 24)
          : samples) {
          signal.throwIfAborted();
          const p = placements.find(
              (p) => artworkTargetKey(p.target) === artworkTargetKey(target),
            )!,
            scene =
              target.kind === "design"
                ? null
                : resolveArtworkScene(input.candidate.project, target);
          const frames: { bytes: Buffer; label: string }[] = [];
          for (const progress of input.overview
            ? [null]
            : [...reviewSamples, null]) {
            await cdp.send("Emulation.setEmulatedMedia", {
              features: [
                {
                  name: "prefers-reduced-motion",
                  value: progress === null ? "reduce" : "no-preference",
                },
              ],
            });
            await evaluate(
              `window.earthReview.mount(${JSON.stringify({ manifest, target, progress, chapterId, contentId, overview: input.overview })})`,
            );
            if (!input.overview) await evaluate("window.scrollTo(0,0)");
            await Promise.all(pending);
            signal.throwIfAborted();
            const capture = await cdp.send("Page.captureScreenshot", {
                format: "png",
                captureBeyondViewport: false,
              }),
              bytes = Buffer.from(capture.data, "base64");
            const label = `${chapterId}${contentId ? ` / ${contentId}` : ""} · ${progress === null ? "reduced motion" : `${progress * 100}%`}`;
            if (progress === null) {
              if (input.overview) overviews.push({ bytes, label });
              else
                await addFrame(
                  await composeReviewSheet([{ bytes, label }], 1),
                  target,
                  view,
                  "still",
                  [scene?.staticProgress ?? 1],
                );
            } else frames.push({ bytes, label });
          }
          if (!input.overview)
            await addFrame(
              await composeReviewSheet(frames, 5),
              target,
              view,
              "motion-sheet",
              reviewSamples,
            );
        }
        if (input.overview)
          for (let start = 0; start < overviews.length; start += 4)
            await addFrame(
              await composeReviewSheet(overviews.slice(start, start + 4), 2),
              targets[0]!,
              view,
              "overview",
              [0],
            );
      }
      if (blocked)
        receipt.unavailable.push({
          target: targets[0]!,
          reason: `${blocked} unauthorized resource requests were blocked; those resources were not inspected.`,
        });
      return renderReceiptSchema.parse(receipt);
      async function addFrame(
        bytes: Buffer,
        target: ArtworkTarget,
        view: "desktop" | "mobile",
        mode: ReviewFrame["mode"],
        progress: number[],
      ) {
        const artifact = await writer.write(bytes);
        receipt.frames.push({
          id: digestBytes(
            JSON.stringify({
              candidate: input.candidate.digest,
              rendererDigest,
              scenes: receipt.sceneDigests,
              target,
              view,
              mode,
              progress,
              ...artifact,
            }),
          ),
          target,
          view,
          mode,
          progress,
          ...artifact,
        });
      }
    } finally {
      await browser.close();
    }
  }
}
