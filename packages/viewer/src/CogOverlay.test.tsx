// @vitest-environment jsdom
import { cleanup, render, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import {
  sourcePresentationSchema,
  type PublicationAsset,
} from "@earth-stories/story-schema";
import { CogOverlay } from "./CogOverlay.js";
const mocks = vi.hoisted(() => ({ open: vi.fn(), layers: vi.fn(() => []) }));
vi.mock("@developmentseed/geotiff", () => ({
  GeoTIFF: { fromUrl: mocks.open },
}));
vi.mock("react-map-gl/maplibre", () => ({ useMap: () => ({}) }));
vi.mock("./DeckOverlay.js", () => ({ DeckOverlay: () => null }));
vi.mock("./CogLayer.js", () => ({ buildCogLayers: mocks.layers }));
vi.mock("./cogProjection.js", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./cogProjection.js")>()),
  resolveCogProjection: async () => "+proj=longlat +datum=WGS84 +no_defs",
}));
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});
it.each([
  ["embedded palette", 1, null, {}, false],
  ["RGB imagery", 3, null, {}, false],
  ["continuous values", 1, [0, 100], {}, true],
  ["explicit categories", 1, [0, 100], { "1": "#ffffff" }, false],
] as const)(
  "reports effective color-ramp availability for %s",
  async (_, channels, rescale, categories, expected) => {
    mocks.open.mockResolvedValue({
      cachedTags: {
        samplesPerPixel: channels,
        bitsPerSample: Array(channels).fill(8),
        sampleFormat: [1],
      },
      crs: 4326,
      bbox: [0, 0, 1, 1],
    });
    const asset = {
      id: "raster",
      kind: "cog",
      cog: null,
      presentation: sourcePresentationSchema.parse({
        rescale,
        categoryColors: categories,
      }),
    } as PublicationAsset;
    const report = vi.fn();
    const error = vi.fn();
    render(
      <CogOverlay
        asset={asset}
        url="/raster.tif"
        onError={error}
        onColorRampAvailable={report}
      />,
    );
    await waitFor(() => {
      expect(error.mock.calls).toEqual([]);
      expect(mocks.layers).toHaveBeenCalled();
    });
    expect(error).not.toHaveBeenCalled();
    expect(report).toHaveBeenLastCalledWith(expected);
  },
);
