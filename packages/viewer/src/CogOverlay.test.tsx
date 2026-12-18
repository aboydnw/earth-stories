// @vitest-environment jsdom
import {
  cleanup,
  render,
  waitFor,
  screen,
  fireEvent,
} from "@testing-library/react";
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

it("retains a three-band primary when the next timeline frame lacks the requested band", async () => {
  const { useRasterTimeline } = await import("./useRasterTimeline.js");
  const { publicationAsset } = await import("./testFixtures.js");
  const first = publicationAsset({
    id: "first",
    kind: "cog",
    href: "/first.tif",
    presentation: sourcePresentationSchema.parse({
      rasterBand: 3,
      rescale: [0, 100],
    }),
  });
  const last = publicationAsset({ id: "last", kind: "cog", href: "/last.tif" });
  const assets = [first, last];
  const timeline = {
    frames: [
      { id: "first", assetId: first.id, label: "2019" },
      { id: "last", assetId: last.id, label: "2025" },
    ],
    initialFrameId: "first",
  };
  mocks.open.mockImplementation(async (url: string) => ({
    cachedTags: { samplesPerPixel: url.endsWith("first.tif") ? 3 : 1 },
    crs: 4326,
    bbox: [0, 0, 1, 1],
  }));
  function Preview() {
    const raster = useRasterTimeline(timeline, assets, first, "chapter");
    return (
      <>
        <button onClick={() => raster.request(["last"])}>Next</button>
        <output data-testid="displayed">{raster.displayed.join(",")}</output>
        <span role="alert">{raster.error}</span>
        {raster.entries.map((entry) => (
          <CogOverlay
            key={entry.key}
            asset={entry.asset}
            url={entry.asset.href}
            // Simulate successful viewport readiness after metadata validation.
            onBounds={() => raster.ready(entry.frameId)}
            onError={(message) => raster.fail(message, entry.asset.id)}
          />
        ))}
      </>
    );
  }
  render(<Preview />);
  await waitFor(() =>
    expect(screen.getByTestId("displayed").textContent).toBe("first"),
  );
  fireEvent.click(screen.getByRole("button", { name: "Next" }));
  await waitFor(() =>
    expect(screen.getByRole("alert").textContent).toMatch(/band 3.*1 band/i),
  );
  expect(screen.getByTestId("displayed").textContent).toBe("first");
});
