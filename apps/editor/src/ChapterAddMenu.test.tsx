// @vitest-environment jsdom
import { EarthStoriesProvider } from "@earth-stories/ui";
import type { ReactElement } from "react";

function render(ui: ReactElement) {
  return testingRender(ui, { wrapper: EarthStoriesProvider });
}

import { afterEach, describe, expect, it, vi } from "vitest";
import {
  cleanup,
  render as testingRender,
  screen,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ChapterAddMenu } from "./ChapterAddMenu";

afterEach(cleanup);

describe("ChapterAddMenu", () => {
  it("supports arrow navigation, the nested group, and selection", async () => {
    const addProse = vi.fn();
    const toggle = vi.fn();
    render(
      <ChapterAddMenu
        open
        canAddMap={false}
        canAddImage={false}
        canAddChart={false}
        onToggle={toggle}
        onAddProse={addProse}
        onAddScrolly={() => undefined}
        onAddMap={() => undefined}
        onAddImage={() => undefined}
        onAddVideo={() => undefined}
        onAddChart={() => undefined}
        onAddFlyover={() => undefined}
      />,
    );
    const trigger = screen.getByRole("button", { name: /add chapter/i });
    trigger.focus();
    await userEvent.keyboard("{ArrowDown}");
    expect(document.activeElement).toBe(
      screen.getByRole("menuitem", { name: /text/i }),
    );
    await userEvent.keyboard("{End}");
    expect(document.activeElement).toBe(
      screen.getByRole("menuitem", { name: /more chapter types/i }),
    );
    expect(screen.queryByRole("menuitem", { name: /^video/i })).toBeNull();
    expect(
      screen.getByRole("menuitem", { name: /^map/i }).hasAttribute("disabled"),
    ).toBe(true);
    const more = screen.getByRole("menuitem", {
      name: /more chapter types/i,
    });
    expect(more.getAttribute("aria-expanded")).toBe("false");
    await userEvent.keyboard("{Enter}");
    expect(more.getAttribute("aria-expanded")).toBe("true");
    expect(screen.getByRole("menuitem", { name: /^flyover/i })).toBeTruthy();
    await userEvent.keyboard("{Home}{Enter}");
    expect(addProse).toHaveBeenCalledOnce();
  });

  it("creates image and chart chapters without importing data first", async () => {
    const addData = vi.fn();
    const addImage = vi.fn();
    const addChart = vi.fn();
    render(
      <ChapterAddMenu
        open
        canAddMap={false}
        canAddImage={false}
        canAddChart={false}
        onToggle={() => undefined}
        onAddDataForType={addData}
        onAddProse={() => undefined}
        onAddScrolly={() => undefined}
        onAddMap={() => undefined}
        onAddImage={addImage}
        onAddVideo={() => undefined}
        onAddChart={addChart}
        onAddFlyover={() => undefined}
      />,
    );
    await userEvent.click(screen.getByRole("menuitem", { name: /image/i }));
    expect(addImage).toHaveBeenCalledOnce();
    expect(addData).not.toHaveBeenCalled();
    await userEvent.click(
      screen.getByRole("menuitem", { name: /more chapter types/i }),
    );
    await userEvent.click(screen.getByRole("menuitem", { name: /^chart/i }));
    expect(addChart).toHaveBeenCalledOnce();
    await userEvent.click(screen.getByRole("menuitem", { name: /^map/i }));
    expect(addData).toHaveBeenCalledWith("map");
    await userEvent.click(
      screen.getByRole("menuitem", { name: /guided tour/i }),
    );
    expect(addData).toHaveBeenCalledWith("scrolly");
  });
});

it("keeps experimental illustration creation out of the ordinary menu", () => {
  render(
    <ChapterAddMenu
      open
      canAddMap
      canAddImage
      canAddChart
      onToggle={() => {}}
      onAddIllustrated={() => {}}
      onAddProse={() => {}}
      onAddScrolly={() => {}}
      onAddMap={() => {}}
      onAddImage={() => {}}
      onAddVideo={() => {}}
      onAddChart={() => {}}
      onAddFlyover={() => {}}
    />,
  );
  expect(
    screen.queryByRole("menuitem", { name: /Illustrated scene/ }),
  ).toBeNull();
});
