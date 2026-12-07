// @vitest-environment jsdom
import { render, screen, cleanup } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { StoryViewer } from "./StoryViewer.js";
import { readFileSync } from "node:fs";
import { parsePublicationManifest } from "@earth-stories/story-schema";
const fixture = () =>
  parsePublicationManifest(
    JSON.parse(
      readFileSync(
        "packages/viewer/src/test-fixtures/composed-publication.json",
        "utf8",
      ),
    ),
  );
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
it("renders every original passage once with static scene states and no duplicated headings", () => {
  const manifest = fixture();
  render(<StoryViewer manifest={manifest} snapshotMode />);
  expect(screen.getAllByText("The glacier retreated.")).toHaveLength(1);
  expect(screen.getAllByText("Here is the evidence.")).toHaveLength(1);
  expect(screen.getAllByText("Recorded values.")).toHaveLength(1);
  expect(screen.getAllByRole("heading", { name: "At the ice" })).toHaveLength(
    1,
  );
  expect(
    screen.getAllByRole("img", { name: "Supplied fjord" }).length,
  ).toBeGreaterThan(0);
});
it("uses the complete static reading layout when motion is reduced", () => {
  vi.stubGlobal("matchMedia", () => ({
    matches: true,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
  const { container } = render(<StoryViewer manifest={fixture()} />);
  expect(
    container.querySelector('[data-composition-mode="static"]'),
  ).toBeTruthy();
  expect(screen.getByText("Recorded values.")).toBeTruthy();
});
it("keeps one chapter heading when manual edits leave empty passage boundaries", () => {
  const manifest = fixture();
  manifest.chapters[0]!.narrative = "";
  for (const block of manifest.presentation!.content)
    if (block.chapterId === "opening" && block.kind === "text") {
      block.start = 0;
      block.end = 0;
    }
  render(
    <StoryViewer manifest={parsePublicationManifest(manifest)} snapshotMode />,
  );
  expect(screen.getAllByRole("heading", { name: "At the ice" })).toHaveLength(
    1,
  );
});
