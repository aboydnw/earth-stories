// @vitest-environment jsdom
import { afterEach, expect, it, vi } from "vitest";
import { normalizeArtworkFile } from "./artwork-file";

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it("normalizes a browser-decodable raster into a canonical PNG", async () => {
  const bitmap = {
    width: 1774,
    height: 887,
    close: vi.fn(),
  } as unknown as ImageBitmap;
  vi.stubGlobal("createImageBitmap", vi.fn().mockResolvedValue(bitmap));

  const canvas = document.createElement("canvas");
  const drawImage = vi.fn();
  vi.spyOn(canvas, "getContext").mockReturnValue({ drawImage } as never);
  vi.spyOn(canvas, "toBlob").mockImplementation((callback) =>
    callback(new Blob(["canonical"], { type: "image/png" })),
  );
  const originalCreateElement = document.createElement.bind(document);
  const createElement = vi.spyOn(document, "createElement");
  createElement.mockImplementation((tagName, options) =>
    tagName === "canvas" ? canvas : originalCreateElement(tagName, options),
  );

  await expect(
    normalizeArtworkFile(
      new File(["source"], "illustration.png", { type: "image/png" }),
    ),
  ).resolves.toBe("Y2Fub25pY2Fs");
  expect(drawImage).toHaveBeenCalledWith(bitmap, 0, 0);
  expect(bitmap.close).toHaveBeenCalledOnce();
});

it("reports a useful error when the browser cannot decode the file", async () => {
  vi.stubGlobal(
    "createImageBitmap",
    vi.fn().mockRejectedValue(new Error("native decoder detail")),
  );

  await expect(
    normalizeArtworkFile(
      new File(["not an image"], "illustration.png", { type: "image/png" }),
    ),
  ).rejects.toThrow(
    "Could not decode artwork. Choose a valid PNG, JPEG, or WebP image.",
  );
});
