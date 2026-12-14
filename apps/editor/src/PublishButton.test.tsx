// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import { EarthStoriesProvider } from "@earth-stories/ui";
import { PublishButton } from "./PublishButton";
afterEach(cleanup);
it("opens the publication workshop directly with one click", async () => {
  const onPublish = vi.fn();
  render(
    <EarthStoriesProvider>
      <PublishButton onPublish={onPublish} />
    </EarthStoriesProvider>,
  );
  await userEvent.click(screen.getByRole("button", { name: "Publish" }));
  expect(onPublish).toHaveBeenCalledOnce();
  expect(screen.queryByRole("menu")).toBeNull();
});
it("blocks duplicate publication while busy", async () => {
  const onPublish = vi.fn();
  render(
    <EarthStoriesProvider>
      <PublishButton disabled onPublish={onPublish} />
    </EarthStoriesProvider>,
  );
  await userEvent.click(screen.getByRole("button", { name: "Publish" }));
  expect(onPublish).not.toHaveBeenCalled();
});
