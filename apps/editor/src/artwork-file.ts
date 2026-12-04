const MAX_EDGE = 8192;
const MAX_PIXELS = 16 * 1024 * 1024;

function readBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const data = String(reader.result).split(",")[1];
      if (data) resolve(data);
      else reject(new Error("Could not read the normalized artwork."));
    };
    reader.onerror = () =>
      reject(new Error("Could not read the normalized artwork."));
    reader.readAsDataURL(blob);
  });
}

/** Decode through the browser and re-encode as a canonical PNG. */
export async function normalizeArtworkFile(file: File): Promise<string> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new Error(
      "Could not decode artwork. Choose a valid PNG, JPEG, or WebP image.",
    );
  }
  try {
    if (
      bitmap.width > MAX_EDGE ||
      bitmap.height > MAX_EDGE ||
      bitmap.width * bitmap.height > MAX_PIXELS
    )
      throw new Error(
        "Images must contain at most 16 million pixels with neither edge above 8192 pixels.",
      );
    const canvas = document.createElement("canvas");
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Could not prepare the artwork canvas.");
    context.drawImage(bitmap, 0, 0);
    const png = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (blob) =>
          blob
            ? resolve(blob)
            : reject(new Error("Could not encode the normalized artwork.")),
        "image/png",
      );
    });
    return readBase64(png);
  } finally {
    bitmap.close();
  }
}
