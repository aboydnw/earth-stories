// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { EarthStoriesProvider } from "@earth-stories/ui";
import { PublishMenu } from "./PublishMenu";

afterEach(cleanup);
function menu(overrides: Partial<Parameters<typeof PublishMenu>[0]> = {}) {
  const props = {
    open: true,
    onOpenChange: vi.fn(),
    serverReadiness: {
      status: "idle",
      result: null,
      error: null,
      key: null,
    } as const,
    chapterCount: 2,
    sourceCount: 0,
    previewReviewed: false,
    onLoadReadiness: vi.fn(),
    onPublish: vi.fn(),
    ...overrides,
  };
  render(
    <EarthStoriesProvider>
      <PublishMenu {...props} />
    </EarthStoriesProvider>,
  );
  return props;
}

describe("PublishMenu", () => {
  it("keeps Preview out of the menu and loads checks", async () => {
    const props = menu();
    expect(props.onLoadReadiness).toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Publish" })).toBeTruthy();
    expect(screen.queryByRole("menuitem", { name: /^Preview/ })).toBeNull();
  });

  it("opens publication details", async () => {
    const props = menu();
    await userEvent.click(
      screen.getByRole("menuitem", { name: /Publish publicly/ }),
    );
    expect(props.onPublish).toHaveBeenCalledOnce();
  });

  it("supports Escape, arrow navigation, and focus return", async () => {
    const props = menu();
    await userEvent.keyboard("{ArrowDown}{Escape}");
    expect(props.onOpenChange).toHaveBeenCalledWith(false);
    expect(document.activeElement).toBe(
      screen.getByRole("button", { name: /^Publish/ }),
    );
  });
});
