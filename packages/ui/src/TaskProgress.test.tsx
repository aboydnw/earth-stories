// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { EarthStoriesProvider, TaskProgress } from "./index";
afterEach(cleanup);
it("announces the current stage and exposes measured progress without navigation controls", () => {
  render(
    <EarthStoriesProvider>
      <TaskProgress
        title="Test.tif"
        label="Import"
        steps={[
          { id: "copy", label: "Copy file", state: "complete" },
          {
            id: "prepare",
            label: "Prepare map",
            state: "active",
            progress: { value: 10, total: 100, label: "Work completed" },
          },
        ]}
      />
    </EarthStoriesProvider>,
  );
  expect(screen.getByRole("status").textContent).toBe(
    "Prepare map: in progress",
  );
  expect(screen.getByRole("progressbar").getAttribute("value")).toBe("10");
  expect(
    screen.getByText("Prepare map").closest("li")?.getAttribute("aria-current"),
  ).toBe("step");
  expect(screen.queryByRole("button")).toBeNull();
});
