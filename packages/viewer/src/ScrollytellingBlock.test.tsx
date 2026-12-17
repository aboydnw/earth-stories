// @vitest-environment jsdom
import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, it, expect, vi } from "vitest";
import {
  publicationChapterSchema,
  publicationVisualAccentSchema,
} from "@earth-stories/story-schema";
import { ScrollytellingBlock } from "./ScrollytellingBlock.js";
const maps = vi.hoisted(
  () =>
    new Map<string, { onReady?: () => void; onCameraSettled?: () => void }>(),
);
vi.mock("./MapChapter.js", () => ({
  MapChapter: ({
    chapter,
    interactive,
    asset,
    onReady,
    onCameraSettled,
  }: {
    interactive?: boolean;
    asset?: { id: string } | null;
    onReady?: () => void;
    onCameraSettled?: () => void;
    chapter: { id: string; transition?: string; layerOverrides?: unknown };
  }) => {
    if (asset) maps.set(asset.id, { onReady, onCameraSettled });
    return (
      <div
        data-testid="shared-map"
        data-interactive={String(interactive)}
        data-chapter={chapter.id}
        data-transition={chapter.transition}
        data-overrides={JSON.stringify(chapter.layerOverrides)}
      />
    );
  },
}));
afterEach(() => {
  cleanup();
  maps.clear();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});
it("keeps companion art outside overlay cards while retaining one shared map", () => {
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      observe() {}
      disconnect() {}
    },
  );
  const chapters = ["first", "second"]
    .map((id) =>
      publicationChapterSchema.parse({
        id,
        type: "scrolly",
        title: id,
        narrative: `Original ${id}`,
        assetId: "map",
        overlayAssetIds: [],
        transition: "instant",
        overlayPosition: "left",
        camera: { center: [0, 0], zoom: 2, bearing: 0, pitch: 0 },
      }),
    )
    .map((c) => {
      if (c.type !== "scrolly") throw Error("Invalid fixture");
      return c;
    });
  const accent = publicationVisualAccentSchema.parse({
    id: "companion",
    chapterId: "first",
    placement: "trailing",
    alt: "Illustrative clouds",
    scene: {
      width: 1000,
      height: 500,
      layers: [{ id: "cloud", kind: "path", pathData: "M 0 0 L 1 0 L .5 1 Z" }],
    },
  });
  const { container } = render(
    <ScrollytellingBlock
      chapters={chapters}
      startIndex={0}
      assets={new Map()}
      basemapStyle="/style.json"
      runtimePolicy={{
        offline: false,
        runtimeAssets: [],
        projectionDefinitions: [],
        dependencies: [],
      }}
      visualAccents={[accent]}
      snapshotMode
    />,
  );
  expect(
    screen
      .getByRole("img", { name: "Illustrative clouds" })
      .closest(".story-scrolly__card"),
  ).toBeNull();
  expect(screen.getAllByTestId("shared-map")).toHaveLength(1);
  expect(container.querySelectorAll("[data-scrolly-step]")).toHaveLength(2);
  expect(screen.getAllByText("Original first")).toHaveLength(1);
});

it("keeps every Article stop map and its text available with reduced motion", () => {
  vi.stubGlobal("matchMedia", () => ({
    matches: true,
    addEventListener() {},
    removeEventListener() {},
  }));
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      observe() {}
      disconnect() {}
    },
  );
  const chapters = ["one", "two"]
    .map((id) =>
      publicationChapterSchema.parse({
        id,
        type: "scrolly",
        title: id,
        narrative: `Text ${id}`,
        assetId: "map",
        overlayAssetIds: [],
        transition: "fly-to",
        overlayPosition: "left",
        camera: { center: [0, 0], zoom: 2, bearing: 0, pitch: 0 },
      }),
    )
    .filter(
      (c): c is Extract<typeof c, { type: "scrolly" }> => c.type === "scrolly",
    );
  render(
    <ScrollytellingBlock
      article
      chapters={chapters}
      startIndex={0}
      assets={new Map()}
      basemapStyle="/style.json"
      runtimePolicy={{
        offline: false,
        runtimeAssets: [],
        projectionDefinitions: [],
        dependencies: [],
      }}
      snapshotMode
    />,
  );
  expect(screen.getAllByTestId("shared-map")).toHaveLength(2);
  expect(screen.getByText("Text one")).toBeTruthy();
  expect(screen.getByText("Text two")).toBeTruthy();
});

it("resumes observing guided steps when resizing out of the static layout", () => {
  let onMediaChange = () => {};
  const media = {
    matches: true,
    addEventListener: (_: string, fn: () => void) => {
      onMediaChange = fn;
    },
    removeEventListener() {},
  };
  vi.stubGlobal("matchMedia", () => media);
  const observe = vi.fn();
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      observe = observe;
      disconnect() {}
    },
  );
  const chapter = publicationChapterSchema.parse({
    id: "one",
    type: "scrolly",
    title: "One",
    narrative: "Text",
    assetId: "map",
    overlayAssetIds: [],
    transition: "instant",
    overlayPosition: "left",
    camera: { center: [0, 0], zoom: 2, bearing: 0, pitch: 0 },
  });
  if (chapter.type !== "scrolly") throw Error("Invalid fixture");
  const { container } = render(
    <ScrollytellingBlock
      article
      chapters={[chapter]}
      startIndex={0}
      assets={new Map()}
      basemapStyle="/style.json"
      runtimePolicy={{
        offline: false,
        runtimeAssets: [],
        projectionDefinitions: [],
        dependencies: [],
      }}
    />,
  );
  expect(container.querySelector(".story-scrolly-static")).not.toBeNull();
  observe.mockClear();
  act(() => {
    media.matches = false;
    onMediaChange();
  });
  expect(container.querySelector(".story-scrolly")).not.toBeNull();
  expect(observe).toHaveBeenCalledWith(
    container.querySelector("[data-scrolly-step]"),
  );
});

it("updates stop appearance and camera props without remounting the shared scene", () => {
  let intersect: IntersectionObserverCallback;
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      constructor(callback: IntersectionObserverCallback) {
        intersect = callback;
      }
      observe() {}
      disconnect() {}
    },
  );
  const chapters = ["first", "second"].map((id, index) => {
    const chapter = publicationChapterSchema.parse({
      id,
      type: "scrolly",
      title: id,
      narrative: id,
      assetId: "map",
      overlayAssetIds: [],
      transition: "fly-to",
      overlayPosition: "left",
      camera: { center: [index, 0], zoom: 2, bearing: 0, pitch: 0 },
      layerOverrides: {
        map: { presentation: { color: index ? "#123456" : "#654321" } },
      },
    });
    if (chapter.type !== "scrolly") throw Error("Invalid fixture");
    return chapter;
  });
  const { container } = render(
    <ScrollytellingBlock
      chapters={chapters}
      startIndex={0}
      assets={new Map()}
      basemapStyle="/style.json"
      runtimePolicy={{
        offline: false,
        runtimeAssets: [],
        projectionDefinitions: [],
        dependencies: [],
      }}
    />,
  );
  const original = screen.getByTestId("shared-map");
  expect(original.dataset.interactive).toBe("true");
  act(() =>
    intersect!(
      [
        {
          isIntersecting: true,
          intersectionRatio: 1,
          target: container.querySelector('[data-scrolly-step="1"]')!,
        } as IntersectionObserverEntry,
      ],
      {} as IntersectionObserver,
    ),
  );
  expect(screen.getByTestId("shared-map")).toBe(original);
  expect(original.dataset.chapter).toBe("second");
  expect(original.dataset.transition).toBe("fly-to");
  expect(original.dataset.overrides).toContain("#123456");
});

function transitionFixture(reduced = false) {
  vi.useFakeTimers();
  vi.stubGlobal("matchMedia", () => ({
    matches: reduced,
    addEventListener() {},
    removeEventListener() {},
  }));
  let intersect: IntersectionObserverCallback;
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      constructor(callback: IntersectionObserverCallback) {
        intersect = callback;
      }
      observe() {}
      disconnect() {}
    },
  );
  const chapters = ["a", "b", "c"].map((id, index) => {
    const chapter = publicationChapterSchema.parse({
      id,
      type: "scrolly",
      title: id,
      narrative: id,
      overlayPosition: "left",
      assetId: id,
      overlayAssetIds: [],
      transition: "fly-to",
      camera: { center: [index, 0], zoom: 2 + index, bearing: 0, pitch: 0 },
    });
    if (chapter.type !== "scrolly") throw Error("Invalid fixture");
    return chapter;
  });
  const assets = new Map(
    chapters.map((c) => [
      c.assetId,
      {
        id: c.assetId,
      } as import("@earth-stories/story-schema").PublicationAsset,
    ]),
  );
  const view = render(
    <ScrollytellingBlock
      chapters={chapters}
      startIndex={0}
      assets={assets}
      basemapStyle="/style.json"
      runtimePolicy={{
        offline: false,
        runtimeAssets: [],
        projectionDefinitions: [],
        dependencies: [],
      }}
    />,
  );
  const select = (index: number) =>
    act(() =>
      intersect!(
        [
          {
            isIntersecting: true,
            intersectionRatio: 1,
            target: view.container.querySelector(
              `[data-scrolly-step="${index}"]`,
            )!,
          } as IntersectionObserverEntry,
        ],
        {} as IntersectionObserver,
      ),
    );
  const ready = (id: string) => act(() => maps.get(id)?.onReady?.());
  const settled = (id: string) => act(() => maps.get(id)?.onCameraSettled?.());
  return { ...view, select, ready, settled };
}

it("waits for both camera positions and incoming data, then retains the outgoing map through the fade", () => {
  const v = transitionFixture();
  v.select(1);
  v.ready("b");
  expect(screen.getAllByTestId("shared-map")).toHaveLength(2);
  expect(v.container.querySelector(".is-entering")).toBeNull();
  v.settled("b");
  expect(v.container.querySelector(".is-entering")).toBeNull();
  v.settled("a");
  expect(v.container.querySelector(".is-entering")).not.toBeNull();
  act(() => vi.advanceTimersByTime(399));
  expect(screen.getAllByTestId("shared-map")).toHaveLength(2);
  act(() => vi.advanceTimersByTime(1));
  expect(screen.getAllByTestId("shared-map")).toHaveLength(1);
  expect(screen.getByTestId("shared-map").dataset.chapter).toBe("b");
});

it("keeps the outgoing map when data arrives after the flight", () => {
  const v = transitionFixture();
  v.select(1);
  v.settled("a");
  v.settled("b");
  act(() => vi.advanceTimersByTime(5000));
  expect(v.container.querySelector(".is-entering")).toBeNull();
  expect(screen.getAllByTestId("shared-map")).toHaveLength(2);
  v.ready("b");
  expect(v.container.querySelector(".is-entering")).not.toBeNull();
});

it("cancels a fade on rapid navigation and ignores obsolete readiness callbacks", () => {
  const v = transitionFixture();
  v.select(1);
  v.ready("b");
  v.settled("a");
  v.settled("b");
  const stale = maps.get("b")!;
  v.select(2);
  act(() => {
    stale.onReady?.();
    stale.onCameraSettled?.();
    vi.advanceTimersByTime(1000);
  });
  expect(v.container.querySelector(".is-entering")).toBeNull();
  expect(screen.getAllByTestId("shared-map")).toHaveLength(2);
  v.select(0);
  act(() => vi.advanceTimersByTime(1000));
  expect(screen.getAllByTestId("shared-map")).toHaveLength(1);
  expect(screen.getByTestId("shared-map").dataset.chapter).toBe("a");
  v.select(1);
  expect(v.container.querySelector(".is-entering")).toBeNull();
});

it("swaps ready maps without a fade for reduced motion", () => {
  const v = transitionFixture(true);
  v.select(1);
  v.ready("b");
  v.settled("a");
  v.settled("b");
  expect(v.container.querySelector(".is-entering")).toBeNull();
  expect(screen.getAllByTestId("shared-map")).toHaveLength(1);
});
