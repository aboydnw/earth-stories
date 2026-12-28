import { describe, expect, it } from "vitest";
import { colorize } from "./CogLayer.js";

describe("colorize", () => {
  it("emits float literals for integer rescale and category values", () => {
    const module = colorize("terrain", false, { "0": "#ffffff" }, [0, 1]);
    const shader = module.inject["fs:DECKGL_FILTER_COLOR"];

    expect(shader).toContain("float rawValue = 0.0 + value * 1.0;");
    expect(shader).toContain("rawValue - 0.0");
    expect(shader).toContain("vec3(1.0,1.0,1.0)");
  });

  it("reverses the ramp so the first mix starts from the final stop", () => {
    const forward = colorize("blues", false, {}, [0, 1]).inject[
      "fs:DECKGL_FILTER_COLOR"
    ];
    const reversed = colorize("blues", true, {}, [0, 1]).inject[
      "fs:DECKGL_FILTER_COLOR"
    ];

    expect(reversed).not.toEqual(forward);
    expect(forward).toContain("vec3(0.9686274509803922,");
    expect(reversed).toContain("vec3(0.03137254901960784,");
  });
});

it.each(["band-separate", "pixel-interleaved"])(
  "rejects tiles with an unavailable band instead of substituting one (%s)",
  async (layout) => {
    const { buildCogLayers } = await import("./CogLayer.js");
    const { publicationAsset } = await import("./testFixtures.js");
    const asset = publicationAsset();
    asset.presentation.rasterBand = 3;
    const errors: string[] = [];
    const [layer] = buildCogLayers(asset, "/three-band.tif", (error) =>
      errors.push(error),
    );
    const getTileData = (
      layer as unknown as {
        props: {
          getTileData: (image: unknown, options: unknown) => Promise<unknown>;
        };
      }
    ).props.getTileData;
    await expect(
      getTileData(
        {
          fetchTile: async () => ({
            array: {
              width: 1,
              height: 1,
              count: 1,
              layout,
              bands: [new Uint8Array([42])],
              data: new Uint8Array([42]),
              nodata: null,
              mask: null,
            },
          }),
        },
        { x: 0, y: 0 },
      ),
    ).rejects.toThrow(/band 3.*1 band/);
    expect(errors).toHaveLength(1);
    expect(errors[0]).toMatch(/band 3.*1 band/);
  },
);

it("does not report a cancelled TIFF read wrapped by the HTTP source as a map failure", async () => {
  const { SourceHttp } = await import("@chunkd/source-http");
  const { buildCogLayers } = await import("./CogLayer.js");
  const { publicationAsset } = await import("./testFixtures.js");
  const errors: string[] = [];
  const [layer] = buildCogLayers(publicationAsset(), "/raster.tif", (error) =>
    errors.push(error),
  );
  const getTileData = (
    layer as unknown as {
      props: {
        getTileData: (image: unknown, options: unknown) => Promise<unknown>;
      };
    }
  ).props.getTileData;
  const source = new SourceHttp("https://example.invalid/raster.tif");
  const controller = new AbortController();
  controller.abort();
  await expect(
    getTileData(
      {
        fetchTile: (_x: number, _y: number, options: { signal: AbortSignal }) =>
          source.fetch(0, 100, options),
      },
      { x: 0, y: 0, signal: controller.signal },
    ),
  ).rejects.toThrow("Failed to fetch");
  expect(errors).toEqual([]);
});

it.each([null, [0, 100] as [number, number]])(
  "ignores wrapped cancellations but reports real tile failures (rescale %s)",
  async (rescale) => {
    const { buildCogLayers } = await import("./CogLayer.js");
    const { publicationAsset } = await import("./testFixtures.js");
    const errors: string[] = [];
    const [layer] = buildCogLayers(
      publicationAsset(),
      "/raster.tif",
      (error) => errors.push(error),
      rescale,
    );
    const onTileError = (
      layer as unknown as { props: { onTileError: (error: Error) => void } }
    ).props.onTileError;
    onTileError(
      new Error("Failed to fetch", {
        cause: new DOMException("Aborted", "AbortError"),
      }),
    );
    expect(errors).toEqual([]);
    onTileError(
      new Error("Failed to fetch", { cause: new Error("Connection refused") }),
    );
    expect(errors).toEqual(["Failed to fetch"]);
  },
);
