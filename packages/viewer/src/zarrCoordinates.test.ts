import { afterEach, expect, it, vi } from "vitest";
import { readZarrCoordinate } from "./zarrCoordinates.js";
afterEach(() => vi.unstubAllGlobals());
it("reads only a bounded time coordinate and retains non-Gregorian units", async () => {
  const requests: string[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (request: Request) => {
      const path = new URL(request.url).pathname;
      requests.push(path);
      if (path.endsWith("/.zarray"))
        return Response.json({
          zarr_format: 2,
          shape: [2],
          chunks: [2],
          dtype: "<f8",
          compressor: null,
          fill_value: null,
          order: "C",
          filters: null,
        });
      if (path.endsWith("/.zattrs"))
        return Response.json({
          units: "days since 2000-01-01",
          calendar: "360_day",
        });
      if (path.endsWith("/0")) return new Response(new Float64Array([0, 30]));
      return new Response(null, { status: 404 });
    }),
  );
  expect(
    await readZarrCoordinate(
      "https://example.com/cube.zarr",
      "temperature",
      "time",
      new AbortController().signal,
    ),
  ).toEqual([
    "0 days since 2000-01-01 (360_day calendar)",
    "30 days since 2000-01-01 (360_day calendar)",
  ]);
  expect(requests.every((path) => path.startsWith("/cube.zarr/time/"))).toBe(
    true,
  );
  expect(requests.length).toBeLessThanOrEqual(12);
});
it("declines oversized coordinate chunks before fetching them", async () => {
  const requests: string[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (request: Request) => {
      const path = new URL(request.url).pathname;
      requests.push(path);
      if (path.endsWith("/.zarray"))
        return Response.json({
          zarr_format: 2,
          shape: [10000],
          chunks: [10000],
          dtype: "<f8",
          compressor: null,
          fill_value: null,
          order: "C",
          filters: null,
        });
      return new Response(null, { status: 404 });
    }),
  );
  await expect(
    readZarrCoordinate(
      "https://example.com/cube.zarr",
      "temperature",
      "time",
      new AbortController().signal,
    ),
  ).rejects.toThrow("bounded preview limit");
  expect(requests.some((path) => path.endsWith("/0"))).toBe(false);
});
