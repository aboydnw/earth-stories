import * as zarr from "zarrita";

/** Read one small coordinate vector, never the data cube or a store traversal. */
export async function readZarrCoordinate(
  href: string,
  variable: string,
  dimension: string,
  signal: AbortSignal,
): Promise<string[]> {
  const base = new URL(href);
  if (!base.pathname.endsWith("/")) base.pathname += "/";
  const parent =
    variable === "/" ? "" : variable.slice(0, variable.lastIndexOf("/") + 1);
  const path = `${parent}${dimension}`;
  if (
    path.split("/").some((part) => part === ".." || part === ".") ||
    /[?#\\]/.test(path)
  )
    throw Error("Invalid coordinate path");
  let requests = 0;
  let total = 0;
  const store = new zarr.FetchStore(new URL(path, base), {
    fetch: async (request) => {
      if (++requests > 12)
        throw Error("Coordinate metadata request limit reached");
      const response = await fetch(request, { signal, credentials: "omit" });
      if (!response.ok) return response;
      const reader = response.body?.getReader();
      const chunks: Uint8Array[] = [];
      try {
        while (reader) {
          const result = await reader.read();
          if (result.done) break;
          total += result.value.byteLength;
          if (total > 1024 * 1024)
            throw Error("Coordinate metadata exceeds 1 MiB");
          chunks.push(result.value);
        }
      } finally {
        await reader?.cancel();
      }
      return new Response(new Blob(chunks as BlobPart[]), {
        headers: response.headers,
      });
    },
  });
  const array = await zarr.open(store, { kind: "array" });
  if (
    array.shape.length !== 1 ||
    array.shape[0] > 512 ||
    array.chunks.some((size) => size > 512)
  )
    throw Error("Coordinate labels exceed the bounded preview limit");
  const values = await zarr.get(array, [null], { signal });
  const units = typeof array.attrs.units === "string" ? array.attrs.units : "";
  const calendar =
    typeof array.attrs.calendar === "string"
      ? ` (${array.attrs.calendar} calendar)`
      : "";
  return Array.from(
    values.data as ArrayLike<unknown>,
    (value) => `${String(value)}${units ? ` ${units}` : ""}${calendar}`,
  );
}
