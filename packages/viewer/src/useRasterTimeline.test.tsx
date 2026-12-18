// @vitest-environment jsdom
import { act, renderHook, cleanup } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { useRasterTimeline } from "./useRasterTimeline.js";
import { publicationAsset } from "./testFixtures.js";
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});
const assets = ["a", "b", "c"].map((id) =>
  publicationAsset({ id, href: `/${id}.tif` }),
);
const timeline = {
  frames: assets.map((a, i) => ({
    id: a.id,
    assetId: a.id,
    label: String(2019 + i),
  })),
  initialFrameId: "a",
};
it("keeps the ready raster visible while loading and ignores superseded selections", () => {
  const { result } = renderHook(() =>
    useRasterTimeline(timeline, assets, assets[0]!, "chapter"),
  );
  act(() => result.current.ready("a"));
  expect(result.current.displayed).toEqual(["a"]);
  act(() => result.current.request(["b"]));
  expect(result.current.displayed).toEqual(["a"]);
  expect(result.current.entries.find((e) => e.frameId === "b")?.range).toEqual([
    0, 0,
  ]);
  act(() => result.current.request(["c"]));
  act(() => result.current.ready("b"));
  expect(result.current.displayed).toEqual(["a"]);
  act(() => result.current.ready("c"));
  expect(result.current.displayed).toEqual(["c"]);
  act(() => result.current.request(["a"]));
  expect(result.current.pending).toBe(true);
});
it("waits for both comparison sides, clips in screen space, and retries failed requests", () => {
  const { result } = renderHook(() =>
    useRasterTimeline(
      {
        ...timeline,
        comparison: { leftFrameId: "a", rightFrameId: "b", position: 0.3 },
      },
      assets,
      assets[0]!,
      "chapter",
    ),
  );
  act(() => result.current.ready("a"));
  expect(result.current.displayed).toEqual([]);
  act(() => result.current.fail("Tile unavailable"));
  act(() => result.current.ready("b"));
  expect(result.current.displayed).toEqual([]);
  act(() => result.current.retry());
  act(() => {
    result.current.ready("a");
    result.current.ready("b");
  });
  expect(result.current.entries.map((e) => e.range)).toEqual([
    [0, 0.3],
    [0.3, 1],
  ]);
  act(() => result.current.setPosition(0.7));
  expect(result.current.entries.map((e) => e.range)).toEqual([
    [0, 0.7],
    [0.7, 1],
  ]);
  expect(result.current.playing).toBe(false);
});
it("playback waits for readiness and resets when the chapter changes", () => {
  vi.useFakeTimers();
  const { result, rerender } = renderHook(
    ({ id }) => useRasterTimeline(timeline, assets, assets[0]!, id),
    { initialProps: { id: "one" } },
  );
  act(() => result.current.toggle());
  act(() => vi.advanceTimersByTime(5000));
  expect(result.current.requested).toEqual(["a"]);
  act(() => result.current.ready("a"));
  act(() => vi.advanceTimersByTime(1500));
  expect(result.current.requested).toEqual(["b"]);
  act(() => vi.advanceTimersByTime(5000));
  expect(result.current.requested).toEqual(["b"]);
  rerender({ id: "two" });
  expect(result.current.requested).toEqual(["a"]);
  expect(result.current.playing).toBe(false);
});

it("ignores late success and error callbacks from before a retry", () => {
  const { result } = renderHook(() =>
    useRasterTimeline(timeline, assets, assets[0]!, "chapter"),
  );
  const stale = result.current;
  act(() => result.current.fail("First request failed", "a"));
  act(() => result.current.retry());
  act(() => {
    stale.ready("a");
    stale.fail("Late failure", "a");
  });
  expect(result.current.error).toBe("");
  expect(result.current.pending).toBe(true);
  expect(result.current.displayed).toEqual([]);
  act(() => result.current.ready("a"));
  expect(result.current.displayed).toEqual(["a"]);
});

it("keeps the previous frame mounted throughout a failed incoming frame retry", () => {
  const { result } = renderHook(() =>
    useRasterTimeline(timeline, assets, assets[0]!, "chapter"),
  );
  act(() => result.current.ready("a"));
  const key = result.current.entries[0]!.key;
  act(() => result.current.request(["b"]));
  act(() => result.current.fail("Missing tile", "b"));
  act(() => result.current.retry());
  expect(result.current.displayed).toEqual(["a"]);
  expect(result.current.entries.find((e) => e.frameId === "a")!.key).toBe(key);
  act(() => result.current.ready("b"));
  expect(result.current.displayed).toEqual(["b"]);
});
