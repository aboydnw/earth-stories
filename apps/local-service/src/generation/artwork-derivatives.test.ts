import { it, expect, vi } from "vitest";
import { createCanvas } from "@napi-rs/canvas";
import { prepareDerivative } from "./artwork-derivatives.js";
import { prepareSuppliedArtwork } from "./supplied-artwork.js";
const signal = new AbortController().signal;
async function reference(allowDerivatives = true) {
  const data = (await createCanvas(200, 200).encode("png")).toString("base64");
  return prepareSuppliedArtwork(
    [
      {
        kind: "upload",
        name: "Fjord",
        classification: "visual-style",
        mediaType: "image/png",
        data,
        artworkRole: "original",
        usage: "reference",
        allowDerivatives,
      },
    ],
    signal,
  );
}
it("requires explicit capability and derivative permission before calling a provider", async () => {
  const input = await reference(false);
  const ref = input.references[0]!;
  const request = {
    id: "retreat",
    sourceId: ref.artwork!.sourceId,
    name: "Retreated ice",
    prompt: "Reveal the fjord behind the glacier.",
  };
  const provider = { edit: vi.fn() };
  await expect(
    prepareDerivative(
      ref,
      input.contents.values().next().value!,
      request,
      provider,
      signal,
    ),
  ).rejects.toThrow(/permission|allowed/);
  expect(provider.edit).not.toHaveBeenCalled();
  ref.artwork!.allowDerivatives = true;
  await expect(
    prepareDerivative(
      ref,
      input.contents.values().next().value!,
      request,
      undefined,
      signal,
    ),
  ).rejects.toThrow(/unavailable/);
});
it("normalizes valid output, records parent identity, and returns nothing after cancellation or invalid output", async () => {
  const input = await reference();
  const ref = input.references[0]!;
  const request = {
    id: "retreat",
    sourceId: ref.artwork!.sourceId,
    name: "Retreated ice",
    prompt: "Reveal the fjord behind the glacier.",
  };
  const bytes = input.contents.values().next().value!;
  const result = await prepareDerivative(
    ref,
    bytes,
    request,
    { edit: async () => ({ bytes, model: "test-image-editor" }) },
    signal,
  );
  expect(result.asset.parentSourceId).toBe(ref.artwork!.sourceId);
  expect(result.asset.origin).toBe("derivative");
  expect(result.asset.prompt).toBe(request.prompt);
  await expect(
    prepareDerivative(
      ref,
      bytes,
      request,
      { edit: async () => ({ bytes: Buffer.from("bad"), model: "test" }) },
      signal,
    ),
  ).rejects.toThrow();
  const abort = new AbortController();
  await expect(
    prepareDerivative(
      ref,
      bytes,
      request,
      {
        edit: async () => {
          abort.abort();
          return { bytes, model: "test" };
        },
      },
      abort.signal,
    ),
  ).rejects.toThrow();
});
