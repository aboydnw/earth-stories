/** Exact class lookup before upload to the GPU; no rescale/8-bit value reconstruction. */
export function categoricalPixels(
  values: ArrayLike<number>,
  colors: Record<string, string>,
  fallback: string,
  nodata: number | null,
  mask: ArrayLike<number> | null,
): Uint8Array {
  const rgb = (hex: string) =>
    [1, 3, 5].map((offset) => parseInt(hex.slice(offset, offset + 2), 16));
  const palette = new Map(
    Object.entries(colors).map(([value, color]) => [Number(value), rgb(color)]),
  );
  const other = rgb(fallback);
  const pixels = new Uint8Array(values.length * 4);
  for (let i = 0; i < values.length; i++) {
    const value = Number(values[i]);
    if (!Number.isFinite(value) || value === nodata || mask?.[i] === 0)
      continue;
    pixels.set(palette.get(value) ?? other, i * 4);
    pixels[i * 4 + 3] = 255;
  }
  return pixels;
}
