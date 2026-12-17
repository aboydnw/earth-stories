// @vitest-environment jsdom
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { PublicationChapter } from "@earth-stories/story-schema";
import {
  AtlasMotionContext,
  type AtlasMotionState,
} from "./AtlasMotionContext.js";
import { publicationAsset } from "./testFixtures.js";

vi.mock("react-map-gl/maplibre", async () => {
  const React = await import("react");
  const map = {
    getCenter: () => ({ lng: 0, lat: 0 }),
    getZoom: () => 1,
    getBearing: () => 0,
    getPitch: () => 0,
    once: vi.fn(),
    off: vi.fn(),
    stop: vi.fn(),
    jumpTo: vi.fn(),
    flyTo: vi.fn(),
  };
  return {
    default: React.forwardRef(
      (
        props: {
          children?: React.ReactNode;
          mapStyle?: string;
          projection?: { type: string };
          terrain?: { source: string };
          onError?: (event: { error: Error }) => void;
          onLoad?: () => void;
          onIdle?: () => void;
        },
        ref: React.ForwardedRef<unknown>,
      ) => {
        React.useImperativeHandle(ref, () => ({
          getMap: () => map,
          fitBounds: vi.fn(),
        }));
        React.useEffect(() => {
          props.onLoad?.();
          props.onIdle?.();
        }, []);
        React.useEffect(() => {
          if (props.mapStyle === "error://style")
            props.onError?.({ error: new Error("Map fixture failed") });
        }, [props.mapStyle, props.onError]);
        return (
          <div
            data-testid="map-root"
            className="maplibregl-canvas"
            tabIndex={0}
            data-projection={props.projection?.type ?? "unset"}
            data-terrain={props.terrain?.source ?? "none"}
          >
            {props.children}
          </div>
        );
      },
    ),
    Layer: ({ id, filter }: { id?: string; filter?: unknown }) => (
      <div
        data-testid={id ? `layer-${id}` : undefined}
        data-filter={filter ? JSON.stringify(filter) : undefined}
      />
    ),
    NavigationControl: () => (
      <div className="maplibregl-ctrl">
        <button aria-label="Zoom in">+</button>
      </div>
    ),
    Source: ({
      children,
      id,
      tiles,
      url,
    }: {
      children?: React.ReactNode;
      id?: string;
      tiles?: string[];
      url?: string;
    }) => (
      <div
        data-testid={id ? `source-${id}` : undefined}
        data-locator={url ?? tiles?.[0]}
      >
        {children}
      </div>
    ),
  };
});
vi.mock("maplibre-gl", () => ({ default: { addProtocol: vi.fn() } }));
vi.mock("pmtiles", () => ({
  PMTiles: class {
    getMetadata = async () => ({ vector_layers: [{ id: "admin" }] });
    getHeader = async () => ({
      minLon: -180,
      minLat: -85,
      maxLon: 180,
      maxLat: 85,
    });
  },
  Protocol: class {
    tile = vi.fn();
    add = vi.fn();
  },
}));
vi.mock("./CogOverlay.js", async () => {
  const React = await import("react");
  return {
    CogOverlay: (props: {
      asset: { id: string };
      onReady?: () => void;
      onError: (message: string) => void;
    }) => {
      React.useEffect(() => {
        let active = true;
        queueMicrotask(() => {
          if (!active) return;
          if (props.asset.id === "failed-overlay")
            props.onError("Overlay fixture failed");
          else props.onReady?.();
        });
        return () => {
          active = false;
        };
      }, [props.asset.id]);
      return null;
    },
  };
});
vi.mock("./TrajectoryOverlay.js", () => ({ TrajectoryOverlay: () => null }));

import { MapChapter, supportsGlobeProjection } from "./MapChapter.js";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const asset = publicationAsset({
  id: "geo",
  kind: "geojson",
  label: "GeoJSON",
  href: "data/geo.json",
  delivery: "included",
  presentation: {
    opacity: 1,
    color: "#000000",
    strokeColor: "#000000",
    radius: 4,
    sourceLayer: null,
    rasterBand: 1,
    rescale: null,
    colormap: "viridis",
    colormapReversed: false,
    legendTitle: "",
    legendVisible: false,
    symbolProperty: null,
    categoryColors: {},
    filterProperty: null,
    filterValue: null,
  },
});
const chapter = {
  id: "map",
  type: "map",
  title: "Map",
  narrative: "",
  assetId: asset.id,
  overlayAssetIds: [],
  transition: "instant",
  camera: { center: [0, 20], zoom: 1.5, bearing: 0, pitch: 0 },
} as Extract<PublicationChapter, { type: "map" }>;

describe("MapChapter", () => {
  it("classifies every supported map renderer by globe compatibility", () => {
    for (const kind of ["pmtiles", "geojson", "xyz"] as const)
      expect(supportsGlobeProjection(publicationAsset({ kind }))).toBe(true);
    for (const kind of [
      "cog",
      "geoparquet",
      "zarr",
      "trajectory",
      "copc",
    ] as const)
      expect(supportsGlobeProjection(publicationAsset({ kind }))).toBe(false);
  });

  it("uses Mercator for an authored globe with a deck-backed primary source", () => {
    render(
      <MapChapter
        chapter={{
          ...chapter,
          camera: { ...chapter.camera, globe: true },
        }}
        asset={publicationAsset({ id: "raster", kind: "cog" })}
        basemapStyle="local/style.json"
      />,
    );

    expect(screen.getByTestId("map-root").getAttribute("data-projection")).toBe(
      "mercator",
    );
    expect(
      screen.getByText(
        "Mercator is used because this dataset renderer does not support globe view.",
      ),
    ).toBeTruthy();
  });

  it("uses Mercator when an authored globe has a deck-backed overlay", () => {
    render(
      <MapChapter
        chapter={{
          ...chapter,
          camera: { ...chapter.camera, globe: true },
        }}
        asset={publicationAsset({ id: "base", kind: "xyz" })}
        overlayAssets={[publicationAsset({ id: "track", kind: "trajectory" })]}
        basemapStyle="local/style.json"
      />,
    );

    expect(screen.getByTestId("map-root").getAttribute("data-projection")).toBe(
      "mercator",
    );
    expect(
      screen.getByText(
        "Mercator is used because this dataset renderer does not support globe view.",
      ),
    ).toBeTruthy();
  });

  it("explicitly resets the map projection when Globe is turned off", () => {
    const asset = publicationAsset({ kind: "geojson" });
    const view = render(
      <MapChapter
        chapter={{ ...chapter, camera: { ...chapter.camera, globe: true } }}
        asset={asset}
        basemapStyle="local/style.json"
      />,
    );
    expect(screen.getByTestId("map-root").getAttribute("data-projection")).toBe(
      "globe",
    );
    view.rerender(
      <MapChapter
        chapter={{ ...chapter, camera: { ...chapter.camera, globe: false } }}
        asset={asset}
        basemapStyle="local/style.json"
      />,
    );
    expect(screen.getByTestId("map-root").getAttribute("data-projection")).toBe(
      "mercator",
    );
  });

  it("preserves an authored globe for a PMTiles-only map", () => {
    render(
      <MapChapter
        chapter={{
          ...chapter,
          camera: { ...chapter.camera, globe: true },
        }}
        asset={publicationAsset({
          id: "boundaries",
          kind: "pmtiles",
          tileType: "vector",
        })}
        basemapStyle="local/style.json"
      />,
    );

    expect(screen.getByTestId("map-root").getAttribute("data-projection")).toBe(
      "globe",
    );
    expect(
      screen.queryByText(
        "Mercator is used because this dataset renderer does not support globe view.",
      ),
    ).toBeNull();
  });

  it("limits point and polygon styling to their actual geometry in mixed GeoJSON", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue({
      ok: true,
      json: async () => ({
        type: "FeatureCollection",
        features: [],
      }),
    } as Response);

    render(
      <MapChapter
        chapter={chapter}
        asset={publicationAsset({
          id: "mixed",
          kind: "geojson",
          href: "data/mixed.geojson",
          presentation: {
            ...publicationAsset().presentation,
            filterProperty: null,
            filterValue: null,
          },
        })}
        basemapStyle="local/style.json"
      />,
    );

    const points = await screen.findByTestId("layer-mixed-points");
    expect(JSON.parse(points.getAttribute("data-filter") ?? "null")).toEqual([
      "==",
      ["geometry-type"],
      "Point",
    ]);
    expect(
      JSON.parse(
        screen.getByTestId("layer-mixed-fill").getAttribute("data-filter") ??
          "null",
      ),
    ).toEqual(["==", ["geometry-type"], "Polygon"]);
    expect(
      screen.getByTestId("layer-mixed-line").hasAttribute("data-filter"),
    ).toBe(false);
  });

  it("combines geometry and authored filters without losing the line data filter", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue({
      ok: true,
      json: async () => ({
        type: "FeatureCollection",
        features: [],
      }),
    } as Response);

    render(
      <MapChapter
        chapter={chapter}
        asset={publicationAsset({
          id: "filtered",
          kind: "geojson",
          href: "data/filtered.geojson",
        })}
        basemapStyle="local/style.json"
      />,
    );

    const points = await screen.findByTestId("layer-filtered-points");
    expect(
      JSON.parse(
        screen.getByTestId("layer-filtered-fill").getAttribute("data-filter") ??
          "null",
      ),
    ).toEqual([
      "all",
      ["==", ["geometry-type"], "Polygon"],
      ["==", ["to-string", ["get", "status"]], "active"],
    ]);
    expect(
      JSON.parse(
        screen.getByTestId("layer-filtered-line").getAttribute("data-filter") ??
          "null",
      ),
    ).toEqual(["==", ["to-string", ["get", "status"]], "active"]);

    expect(JSON.parse(points.getAttribute("data-filter") ?? "null")).toEqual([
      "all",
      ["==", ["geometry-type"], "Point"],
      ["==", ["to-string", ["get", "status"]], "active"],
    ]);
  });

  it("renders terrain and buildings only from declared chapter dependencies", () => {
    const networkChapter = {
      ...chapter,
      camera: {
        ...chapter.camera,
        terrain: { enabled: true, exaggeration: 1 },
        buildings: true,
      },
    };
    const { rerender } = render(
      <MapChapter
        chapter={networkChapter}
        asset={{ ...asset, kind: "xyz" }}
        basemapStyle="local/style.json"
        runtimePolicy={{
          offline: false,
          runtimeAssets: [],
          projectionDefinitions: [],
          dependencies: [],
        }}
      />,
    );

    expect(screen.queryByTestId("source-earth-stories-terrain")).toBeNull();
    expect(screen.getByTestId("map-root").getAttribute("data-terrain")).toBe(
      "none",
    );
    expect(screen.getByText(/terrain is unavailable/i)).toBeTruthy();
    expect(
      screen.queryByTestId("source-earth-stories-buildings-source"),
    ).toBeNull();

    rerender(
      <MapChapter
        chapter={networkChapter}
        asset={{ ...asset, kind: "xyz" }}
        basemapStyle="local/style.json"
        runtimePolicy={{
          offline: false,
          runtimeAssets: [],
          projectionDefinitions: [],
          dependencies: [
            {
              id: "chapter:map:terrain",
              owner: { type: "chapter", id: "map" },
              locator: "https://terrain.test/{z}/{x}/{y}.webp",
              estimatedBytes: null,
              delivery: "connected",
              materialization: "none",
              requirements: ["network"],
            },
            {
              id: "chapter:map:buildings",
              owner: { type: "chapter", id: "map" },
              locator: "https://buildings.test/planet",
              estimatedBytes: null,
              delivery: "connected",
              materialization: "none",
              requirements: ["network"],
            },
          ],
        }}
      />,
    );

    expect(
      screen
        .getByTestId("source-earth-stories-terrain")
        .getAttribute("data-locator"),
    ).toBe("https://terrain.test/{z}/{x}/{y}.webp");
    expect(
      screen
        .getByTestId("source-earth-stories-buildings-source")
        .getAttribute("data-locator"),
    ).toBe("https://buildings.test/planet");
  });

  it("exposes the underlying map error to artifact verification", async () => {
    render(
      <MapChapter
        chapter={chapter}
        asset={{ ...asset, kind: "image" }}
        basemapStyle="error://style"
      />,
    );

    const alert = await screen.findByRole("alert");
    expect(alert.getAttribute("data-error-detail")).toBe("Map fixture failed");
  });

  it("keeps camera rerenders stable and accepts bounds from a replacement source", async () => {
    const onFitAvailabilityChange = vi.fn();
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue({
      ok: true,
      json: async () => ({
        type: "FeatureCollection",
        features: [
          {
            type: "Feature",
            properties: {},
            geometry: { type: "Point", coordinates: [1, 2] },
          },
        ],
      }),
    } as Response);
    const { rerender } = render(
      <MapChapter
        chapter={chapter}
        asset={asset}
        autoFit
        basemapStyle="https://example.com/style.json"
        onFitAvailabilityChange={onFitAvailabilityChange}
      />,
    );
    await waitFor(() => expect(fetchMock).toHaveBeenCalledOnce());

    rerender(
      <MapChapter
        chapter={{ ...chapter, camera: { ...chapter.camera, zoom: 5 } }}
        asset={asset}
        autoFit={false}
        basemapStyle="https://example.com/style.json"
        onFitAvailabilityChange={onFitAvailabilityChange}
      />,
    );
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    expect(fetchMock).toHaveBeenCalledOnce();

    onFitAvailabilityChange.mockClear();
    rerender(
      <MapChapter
        chapter={{ ...chapter, assetId: "geo-2" }}
        asset={{ ...asset, id: "geo-2", href: "data/geo-2.json" }}
        autoFit={false}
        basemapStyle="https://example.com/style.json"
        onFitAvailabilityChange={onFitAvailabilityChange}
      />,
    );
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
    await waitFor(() =>
      expect(onFitAvailabilityChange).toHaveBeenCalledWith(true),
    );
  });

  it("interrupts atlas camera motion on pointer, wheel, and keyboard map input", () => {
    const interrupt = vi.fn();
    const motion: AtlasMotionState = {
      chapterKey: chapter.id,
      active: true,
      progress: 0.5,
      easedProgress: 0.5,
      enabled: true,
      reducedMotion: false,
      paused: false,
      suspended: false,
      transitioning: true,
      running: true,
      interrupted: false,
      pause: vi.fn(),
      resume: vi.fn(),
      skip: vi.fn(),
      setEnabled: vi.fn(),
      interrupt,
    };
    render(
      <AtlasMotionContext.Provider value={motion}>
        <MapChapter
          chapter={chapter}
          asset={{ ...asset, kind: "xyz" }}
          basemapStyle="local/style.json"
          followCamera
        />
      </AtlasMotionContext.Provider>,
    );
    const canvas = screen.getByTestId("map-root");
    fireEvent.pointerDown(canvas);
    fireEvent.wheel(canvas);
    fireEvent.keyDown(canvas, { key: "ArrowUp" });
    const zoom = screen.getByRole("button", { name: "Zoom in" });
    fireEvent.keyDown(zoom, { key: "Enter" });
    fireEvent.keyDown(zoom, { key: " " });
    fireEvent.click(zoom);
    expect(interrupt).toHaveBeenCalledTimes(6);
    fireEvent.keyDown(canvas, { key: "Tab" });
    expect(interrupt).toHaveBeenCalledTimes(6);
  });

  it("keeps the mounted map and ready source visible between consecutive chapters", async () => {
    const props = {
      chapter,
      asset: { ...asset, kind: "xyz" as const },
      basemapStyle: "local/style.json",
    };
    const { container, rerender } = render(<MapChapter {...props} />);
    await waitFor(() =>
      expect(
        container.querySelector(".story-map")?.getAttribute("data-map-ready"),
      ).toBe("true"),
    );
    const canvas = screen.getByTestId("map-root");
    const source = screen.getByTestId("source-geo");
    rerender(
      <MapChapter
        {...props}
        chapter={{
          ...chapter,
          id: "next",
          camera: { ...chapter.camera, zoom: 5 },
        }}
      />,
    );
    expect(screen.getByTestId("map-root")).toBe(canvas);
    expect(screen.getByTestId("source-geo")).toBe(source);
    expect(
      container.querySelector(".story-map")?.getAttribute("data-map-ready"),
    ).toBe("true");
  });
});

it("keeps legacy overlay legends hidden until explicitly enabled locally", () => {
  const primary = {
    ...asset,
    presentation: {
      ...asset.presentation,
      legendVisible: true,
      legendTitle: "Primary legend",
    },
  };
  const overlay = {
    ...primary,
    id: "overlay",
    label: "Overlay data",
    presentation: { ...primary.presentation, legendTitle: "Overlay legend" },
  };
  const props = {
    chapter: { ...chapter, overlayAssetIds: [overlay.id] },
    asset: primary,
    overlayAssets: [overlay],
    basemapStyle: "/style.json",
  };
  const view = render(<MapChapter {...props} />);
  expect(screen.getByText("Legend")).toBeTruthy();
  expect(screen.queryByText("Overlay data")).toBeNull();
  view.rerender(
    <MapChapter
      {...props}
      chapter={{
        ...props.chapter,
        layerOverrides: { overlay: { presentation: { legendVisible: true } } },
      }}
    />,
  );
  expect(screen.getByText("Overlay data")).toBeTruthy();
  view.rerender(
    <MapChapter
      {...props}
      chapter={{
        ...props.chapter,
        layerOverrides: {
          overlay: { visible: false, presentation: { legendVisible: true } },
        },
      }}
    />,
  );
  expect(screen.queryByText("Overlay data")).toBeNull();
});

it("uses the fixed Legend heading despite legacy shared and chapter titles", () => {
  const primary = {
    ...asset,
    presentation: {
      ...asset.presentation,
      legendVisible: true,
      legendTitle: "Shared title",
    },
  };
  const view = render(
    <MapChapter
      chapter={chapter}
      asset={primary}
      overlayAssets={[]}
      basemapStyle="/style.json"
    />,
  );
  expect(screen.getByText("Legend")).toBeTruthy();
  expect(screen.queryByText("Shared title")).toBeNull();
  view.rerender(
    <MapChapter
      chapter={{
        ...chapter,
        layerOverrides: {
          [primary.id]: { presentation: { legendTitle: "Three counties" } },
        },
      }}
      asset={primary}
      overlayAssets={[]}
      basemapStyle="/style.json"
    />,
  );
  expect(screen.getByText("Legend")).toBeTruthy();
  expect(screen.queryByText("Three counties")).toBeNull();
  expect(screen.queryByText("Shared title")).toBeNull();
  expect(primary.presentation.legendTitle).toBe("Shared title");
});

it.each(["overlay", "basemap"])(
  "shows %s warnings alongside a usable raster timeline",
  async (failure) => {
    const first = publicationAsset({ id: "first", kind: "cog" });
    const last = publicationAsset({ id: "last", kind: "cog" });
    render(
      <MapChapter
        chapter={{
          ...chapter,
          assetId: first.id,
          rasterTimeline: {
            frames: [
              { id: "first", assetId: first.id, label: "2019" },
              { id: "last", assetId: last.id, label: "2025" },
            ],
            initialFrameId: "first",
          },
        }}
        asset={first}
        timelineAssets={[first, last]}
        overlayAssets={
          failure === "overlay"
            ? [publicationAsset({ id: "failed-overlay", kind: "cog" })]
            : []
        }
        basemapStyle={
          failure === "basemap"
            ? "error://style"
            : "https://example.org/style.json"
        }
      />,
    );
    const warning = await screen.findByRole("alert");
    expect(warning.getAttribute("data-error-detail")).toBe(
      failure === "overlay" ? "Overlay fixture failed" : "Map fixture failed",
    );
    await waitFor(() =>
      expect(
        document
          .querySelector("[data-raster-caption]")
          ?.getAttribute("data-raster-caption"),
      ).toBe("2019"),
    );
    expect(screen.queryByRole("button", { name: "Retry" })).toBeNull();
  },
);
