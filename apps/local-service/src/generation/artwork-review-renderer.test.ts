import { expect, it } from "vitest";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { createCanvas, loadImage } from "@napi-rs/canvas";
import {
  composeReviewSheet,
  reviewArtifactStore,
  reviewSamples,
  reviewViews,
} from "./artwork-review-renderer.js";
it("uses fixed capture dimensions and samples, verifies PNG bytes and digest-bound reads", async () => {
  expect(reviewViews).toEqual({
    desktop: { width: 1440, height: 900 },
    mobile: { width: 390, height: 844 },
  });
  expect(reviewSamples).toEqual([0, 0.25, 0.5, 0.75, 1]);
  const root = await mkdtemp(join(tmpdir(), "review-artifact-"));
  try {
    const store = reviewArtifactStore(root),
      bytes = await createCanvas(10, 10).encode("png"),
      artifact = await store.write(bytes),
      frame = {
        ...artifact,
        id: "frame",
        target: { kind: "chapter" as const, id: "opening" },
        view: "desktop" as const,
        mode: "still" as const,
        progress: [0],
      };
    expect(await store.read(frame)).toEqual(bytes);
    await writeFile(join(root, artifact.path), Buffer.from("corrupt"));
    await expect(store.read(frame)).rejects.toThrow(/digest/);
    await expect(store.write(Buffer.alloc(5 * 1024 * 1024))).rejects.toThrow(
      /limit/,
    );
    await expect(
      store.write(await createCanvas(1401, 10).encode("png")),
    ).rejects.toThrow(/dimensions/);
    await expect(store.read({ ...frame, path: "../private" })).rejects.toThrow(
      /path/,
    );
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

it("keeps paired stills readable at their native proportions", async () => {
  const mobile = await loadImage(
    await composeReviewSheet(
      [
        {
          bytes: await createCanvas(390, 844).encode("png"),
          label: "Mobile still",
        },
      ],
      1,
    ),
  );
  expect([mobile.width, mobile.height]).toEqual([390, 870]);
  const desktop = await loadImage(
    await composeReviewSheet(
      [
        {
          bytes: await createCanvas(1440, 900).encode("png"),
          label: "Desktop still",
        },
      ],
      1,
    ),
  );
  expect([desktop.width, desktop.height]).toEqual([1400, 901]);
});
