// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { EarthStoriesProvider } from "@earth-stories/ui";
import { WorkspaceScreen } from "./WorkspaceScreen";
vi.mock("./DataWorkspace", () => ({ DataWorkspace: () => null }));
afterEach(cleanup);
beforeEach(() => {
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
});
function setup(invalid = false) {
  const project = {
    id: "pine",
    title: "Pine mortality",
    description: invalid ? "" : "Annual changes",
    updated: "2026-12-17T12:00:00Z",
    chapterCount: 6,
    isExample: false,
    ...(invalid ? { invalidReason: "Project file is missing" } : {}),
  };
  const props = {
    projects: [project],
    examples: {
      stories: [
        {
          id: "sample",
          title: "Sample story",
          description: "Editable example",
          chapterCount: 2,
          formats: ["map"],
          authoringConnectivity: "local" as const,
        },
      ],
      connections: [],
    },
    newTitle: "",
    error: null,
    deleteTarget: null,
    deletePending: false,
    deleteError: null,
    onNewTitleChange: vi.fn(),
    onCreate: vi.fn(),
    onOpen: vi.fn(),
    onRename: vi.fn(),
    onShowProjectFolder: vi.fn(),
    onRequestDelete: vi.fn(),
    onConfirmDelete: vi.fn(),
    onDismissDelete: vi.fn(),
    onOpenExample: vi.fn(),
    view: "stories" as const,
    onViewChange: vi.fn(),
    selectedDatasetId: null,
    onDatasetChange: vi.fn(),
    applicationVersion: null,
  };
  render(
    <EarthStoriesProvider>
      <WorkspaceScreen {...props} />
    </EarthStoriesProvider>,
  );
  return { props, project, user: userEvent.setup() };
}
it("opens stories and examples explicitly and exposes keyboard-accessible menu actions", async () => {
  const { props, project, user } = setup();
  expect(screen.getAllByText(/6 chapters/)).toHaveLength(1);
  expect(document.querySelector("time")?.dateTime).toBe(project.updated);
  await user.click(screen.getByRole("button", { name: "Open Pine mortality" }));
  expect(props.onOpen).toHaveBeenCalledWith("pine");
  await user.click(
    screen.getByRole("button", { name: "Use example Sample story" }),
  );
  expect(props.onOpenExample).toHaveBeenCalledWith("sample");
  const trigger = screen.getByRole("button", {
    name: "More options for Pine mortality",
  });
  trigger.focus();
  await user.keyboard("{Enter}");
  await user.click(await screen.findByRole("menuitem", { name: "Rename" }));
  expect(props.onRename).toHaveBeenCalledWith(project);
  await user.click(trigger);
  await user.click(
    await screen.findByRole("menuitem", { name: "Show project folder" }),
  );
  expect(props.onShowProjectFolder).toHaveBeenCalledWith("pine");
  await user.click(trigger);
  await user.keyboard("{Escape}");
  await waitFor(() => expect(document.activeElement).toBe(trigger));
  await user.click(trigger);
  await user.click(
    await screen.findByRole("menuitem", { name: "Remove story…" }),
  );
  expect(props.onRequestDelete).toHaveBeenCalledWith(project);
  expect(props.onConfirmDelete).not.toHaveBeenCalled();
});
it("keeps repair actions available for unreadable stories", async () => {
  const { user } = setup(true);
  expect(screen.getByText("Project file is missing")).toBeTruthy();
  expect(
    (
      screen.getByRole("button", {
        name: "Open Pine mortality",
      }) as HTMLButtonElement
    ).disabled,
  ).toBe(true);
  await user.click(
    screen.getByRole("button", { name: "More options for Pine mortality" }),
  );
  expect(
    (await screen.findByRole("menuitem", { name: "Rename" })).getAttribute(
      "data-disabled",
    ),
  ).not.toBeNull();
  expect(
    screen.getByRole("menuitem", { name: "Show project folder" }),
  ).toBeTruthy();
  expect(screen.getByRole("menuitem", { name: "Remove story…" })).toBeTruthy();
});
