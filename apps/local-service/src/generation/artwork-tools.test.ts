import { it, expect } from "vitest";
import { createCanvas, loadImage } from "@napi-rs/canvas";
import {
  workflowReferenceThumbnails,
  editArtworkScene,
} from "./artwork-tools.js";
import { makeArtworkProject } from "../../../../packages/story-schema/src/test-fixtures/artwork.js";
it("bounds model reference thumbnails without replacing the authored original", async () => {
  const bytes = await createCanvas(1800, 900).encode("png"),
    reference = {
      id: "style",
      name: "Style",
      classification: "background" as const,
      image: `data:image/png;base64,${bytes.toString("base64")}`,
    };
  const [resized] = await workflowReferenceThumbnails([reference]);
  const decoded = await loadImage(
    Buffer.from(resized!.image!.split(",")[1]!, "base64"),
  );
  expect([decoded.width, decoded.height]).toEqual([1400, 700]);
  expect(reference.image).toBe(
    `data:image/png;base64,${bytes.toString("base64")}`,
  );
  await expect(
    workflowReferenceThumbnails([
      { ...reference, image: "https://example.com/image.png" },
    ]),
  ).rejects.toThrow(/prepared local/);
});
it("rejects a scene edit against a stale revision", () => {
  expect(() =>
    editArtworkScene(
      makeArtworkProject(),
      { kind: "chapter", id: "opening" },
      "a".repeat(64),
      { kind: "rename-scene", name: "Changed" },
    ),
  ).toThrow(/digest/);
});
