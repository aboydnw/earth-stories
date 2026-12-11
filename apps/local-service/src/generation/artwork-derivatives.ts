import {
  generatedAssetSchema,
  derivativeRequestSchema,
  type PreparedReference,
  type DerivativeRequest,
  type ImageEditProvider,
} from "@earth-stories/story-schema";
import { prepareArtworkImage } from "./artwork.js";
import { digestBytes } from "./candidate.js";
/** No filesystem authority in the provider. Only validated output is handed to the job's atomic writer. */
export async function prepareDerivative(
  reference: PreparedReference,
  original: Uint8Array,
  input: DerivativeRequest,
  provider: ImageEditProvider | undefined,
  signal: AbortSignal,
) {
  const request = derivativeRequestSchema.parse(input);
  signal.throwIfAborted();
  if (!reference.artwork?.allowDerivatives)
    throw Error(
      "Derivative artwork is not allowed for this reference; explicit permission is required.",
    );
  if (
    reference.artwork.sourceId !== request.sourceId ||
    digestBytes(original) !== reference.artwork.digest
  )
    throw Error("Derivative source identity changed.");
  if (!provider)
    throw Error(
      "Image editing is unavailable on this AI connection. Use prepared layers or reference-led vector artwork.",
    );
  const result = await provider.edit(
    { image: original, prompt: request.prompt },
    signal,
  );
  signal.throwIfAborted();
  if (
    !result.bytes.length ||
    result.bytes.length > 20 * 1024 * 1024 ||
    !result.model.trim()
  )
    throw Error("Image editor returned invalid output.");
  const normalized = await prepareArtworkImage(
    Buffer.from(result.bytes).toString("base64"),
  );
  signal.throwIfAborted();
  if (
    normalized.width !== reference.artwork.width ||
    normalized.height !== reference.artwork.height
  )
    throw Error(
      "Derivative states must preserve the reference canvas dimensions.",
    );
  const bytes = Buffer.from(normalized.data, "base64"),
    digest = digestBytes(bytes);
  const asset = generatedAssetSchema.parse({
    id: `derived-${request.id}`,
    path: `assets/${digest}.png`,
    digest,
    sizeBytes: bytes.length,
    mediaType: "image/png",
    model: result.model,
    prompt: request.prompt,
    name: request.name,
    origin: "derivative",
    parentSourceId: request.sourceId,
    usage: "reference",
  });
  return { asset, bytes };
}
