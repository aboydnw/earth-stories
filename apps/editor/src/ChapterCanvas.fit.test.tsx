// @vitest-environment jsdom
import { EarthStoriesProvider } from "@earth-stories/ui";
import type { ReactElement } from "react";

function render(ui: ReactElement) {
  return testingRender(ui, { wrapper: EarthStoriesProvider });
}

import {
  cleanup,
  act,
  fireEvent,
  render as testingRender,
  screen,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type {
  Camera,
  ProjectChapter,
  PublicationManifest,
} from "@earth-stories/story-schema";

vi.mock("@earth-stories/viewer", async () => {
  const React = await import("react");
  return {
    StoryViewer: () => <div>Story preview</div>,
    usesLegacyAutomaticFit: (value: Camera) =>
      value.center[0] === 0 &&
      value.center[1] === 20 &&
      value.zoom === 1.5 &&
      value.bearing === 0 &&
      value.pitch === 0,
    FocusedChapterViewer: (props: {
      chapterId: string;
      fitRequestToken?: string;
      commitAutoFit?: boolean;
      onFitAvailabilityChange?: (available: boolean) => void;
      onCameraChange?: (camera: Camera) => void;
      onFitCameraChange?: (camera: Camera) => void;
    }) => {
      React.useEffect(() => {
        props.onFitAvailabilityChange?.(true);
      }, [props.chapterId, props.onFitAvailabilityChange]);
      React.useEffect(() => {
        if (!props.commitAutoFit) return;
        props.onFitCameraChange?.({
          center: [12, 34],
          zoom: 8,
          bearing: 0,
          pitch: 0,
        });
      }, [props.commitAutoFit, props.onFitCameraChange]);
      return (
        <div
          data-testid="focused-viewer"
          data-fit-token={props.fitRequestToken ?? ""}
        >
          <button
            onClick={() =>
              props.onCameraChange?.({
                center: [30, 20],
                zoom: 7,
                bearing: 10,
                pitch: 20,
              })
            }
          >
            Move map
          </button>
        </div>
      );
    },
  };
});

import { ChapterCanvas } from "./ChapterCanvas";

afterEach(cleanup);

const camera = {
  center: [0, 20] as [number, number],
  zoom: 1.5,
  bearing: 0,
  pitch: 0,
};
const chapter = (
  id: string,
  sourceId: string,
): Extract<ProjectChapter, { type: "map" }> => ({
  id,
  type: "map",
  title: id,
  narrative: "",
  sourceId,
  overlaySourceIds: [],
  camera,
});
const manifest = { assets: [], chapters: [] } as unknown as PublicationManifest;

describe("ChapterCanvas fit lifecycle", () => {
  it("does not replay a fit request after switching chapter or source", async () => {
    const { rerender } = render(
      <ChapterCanvas
        selectedChapter={chapter("one", "source-a")}
        focusedManifest={manifest}

        savedCamera={camera}
        onCameraCommit={() => undefined}
      />,
    );
    await userEvent.click(
      screen.getByRole("button", { name: "Use fitted view" }),
    );
    expect(
      screen.getByTestId("focused-viewer").getAttribute("data-fit-token"),
    ).toContain("one:source-a");

    rerender(
      <ChapterCanvas
        selectedChapter={chapter("two", "source-b")}
        focusedManifest={manifest}

        savedCamera={camera}
        onCameraCommit={() => undefined}
      />,
    );
    expect(
      screen.getByTestId("focused-viewer").getAttribute("data-fit-token"),
    ).toBe("");

    rerender(
      <ChapterCanvas
        selectedChapter={chapter("two", "source-c")}
        focusedManifest={manifest}

        savedCamera={camera}
        onCameraCommit={() => undefined}
      />,
    );
    expect(
      screen.getByTestId("focused-viewer").getAttribute("data-fit-token"),
    ).toBe("");
  });

  it("commits the first fitted camera only for an explicit initial-fit intent", () => {
    const onCameraCommit = vi.fn();
    render(
      <ChapterCanvas
        selectedChapter={chapter("new-map", "source")}
        focusedManifest={manifest}

        savedCamera={camera}
        commitInitialFit
        onCameraCommit={onCameraCommit}
      />,
    );
    expect(onCameraCommit).toHaveBeenCalledOnce();
    expect(onCameraCommit).toHaveBeenCalledWith(
      expect.objectContaining({ center: [12, 34], zoom: 8 }),
    );
  });
});

it("automatically commits a tour stop view and flushes before switching stops", () => {
  vi.useFakeTimers();
  try {
    const first = vi.fn(),
      second = vi.fn();
    let flush: (() => void) | null = null;
    const register = (value: (() => void) | null) => {
      flush = value;
    };
    const stop = { ...chapter("stop-one", "source"), type: "scrolly" as const };
    const view = render(
      <ChapterCanvas
        selectedChapter={stop}
        focusedManifest={manifest}
        savedCamera={camera}
        onCameraCommit={first}
        registerCameraFlush={register}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Move map" }));
    expect(first).not.toHaveBeenCalled();
    act(() => vi.advanceTimersByTime(700));
    expect(first).toHaveBeenCalledWith({
      center: [30, 20],
      zoom: 7,
      bearing: 10,
      pitch: 20,
    });
    fireEvent.click(screen.getByRole("button", { name: "Undo view change" }));
    fireEvent.click(screen.getByRole("button", { name: "Move map" }));
    act(() => flush?.());
    expect(first).toHaveBeenLastCalledWith({
      center: [30, 20],
      zoom: 7,
      bearing: 10,
      pitch: 20,
    });
    view.rerender(
      <ChapterCanvas
        selectedChapter={{ ...stop, id: "stop-two" }}
        focusedManifest={manifest}
        savedCamera={camera}
        onCameraCommit={second}
        registerCameraFlush={register}
      />,
    );
    act(() => vi.advanceTimersByTime(1000));
    expect(second).not.toHaveBeenCalled();
  } finally {
    vi.useRealTimers();
  }
});
