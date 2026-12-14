// @vitest-environment jsdom
import { render, screen, cleanup, fireEvent } from "@testing-library/react";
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

it("rejects reader input that would hide part of a two-chapter sequence behind a new section", () => {
  const manifest = fixture();
  manifest.chapters[1] = {
    id: "facts",
    type: "prose",
    title: "Evidence",
    narrative: "Recorded values.",
  };
  manifest.presentation!.content = manifest.presentation!.content.filter(
    (b) => b.id !== "facts:media",
  );
  manifest.presentation!.sections[0]!.steps =
    manifest.presentation!.sections[0]!.steps.slice(0, 1);
  manifest.presentation!.sections[0]!.sceneId = null;
  manifest.visualSequences = [
    {
      id: "retained",
      alt: "Existing continuous fjord",
      caption: "",
      scene: manifest.presentation!.scenes[0]!.scene,
      steps: [
        { chapterId: "opening", start: 0, end: 0.5 },
        { chapterId: "facts", start: 0.5, end: 1 },
      ],
    },
  ];
  expect(() => parsePublicationManifest(manifest)).toThrow(
    /existing visual sequence/,
  );
});

it.each(["leading", "trailing", "margin"] as const)(
  "preserves a covered chapter's %s companion artwork exactly once across split passages",
  (placement) => {
    const manifest = fixture();
    manifest.visualAccents = [
      {
        id: "companion",
        chapterId: "opening",
        alt: "Retained companion",
        placement,
        scene: manifest.presentation!.scenes[0]!.scene,
      },
    ];
    render(
      <StoryViewer
        manifest={parsePublicationManifest(manifest)}
        snapshotMode
      />,
    );
    expect(
      screen.getAllByRole("img", { name: "Retained companion" }),
    ).toHaveLength(1);
    expect(screen.getAllByText("The glacier retreated.")).toHaveLength(1);
    expect(screen.getAllByText("Here is the evidence.")).toHaveLength(1);
    expect(
      document
        .querySelector('[data-visual-accent="companion"]')
        ?.closest("[data-content-id]")
        ?.getAttribute("data-content-id"),
    ).toBe(placement === "trailing" ? "evidence-intro" : "opening:text");
  },
);

it("preserves authored sections when the theme is Atlas", () => {
  const manifest = fixture();
  manifest.publication.theme = "atlas";
  const { container } = render(
    <StoryViewer manifest={manifest} snapshotMode />,
  );
  expect(
    container.querySelector('[data-composition-mode="static"]'),
  ).toBeTruthy();
  expect(screen.getAllByText("The glacier retreated.")).toHaveLength(1);
  expect(screen.getAllByText("Here is the evidence.")).toHaveLength(1);
  expect(
    screen.getAllByRole("img", { name: "Supplied fjord" }).length,
  ).toBeGreaterThan(0);
});

it("uses action labels without a contradictory pressed state for motion", () => {
  vi.stubGlobal("matchMedia", () => ({
    matches: false,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
  const { container } = render(<StoryViewer manifest={fixture()} />);
  const stop = screen.getByRole("button", { name: "Turn motion off" });
  expect(stop.hasAttribute("aria-pressed")).toBe(false);
  fireEvent.click(stop);
  const enable = screen.getByRole("button", { name: "Enable motion" });
  expect(enable.hasAttribute("aria-pressed")).toBe(false);
  expect(
    container.querySelector('[data-composition-mode="static"]'),
  ).toBeTruthy();
  fireEvent.click(enable);
  expect(
    container.querySelector('[data-composition-mode="motion"]'),
  ).toBeTruthy();
});

vi.mock("./ScrollytellingBlock.js", () => ({
  ScrollytellingBlock: ({ chapters }: { chapters: { title: string }[] }) => (
    <div data-testid="guided-group">
      {chapters.map((c) => c.title).join(", ")}
    </div>
  ),
}));
it("preserves adjacent tour boundaries when a story has appearance settings", async () => {
  const manifest = fixture();
  manifest.chapters = ["first", "second"].map((id) => ({
    id,
    tourId: id,
    overlayPosition: "left" as const,
    type: "scrolly" as const,
    title: id,
    narrative: "Stop text",
    assetId: "missing",
    overlayAssetIds: [],
    transition: "instant" as const,
    camera: { center: [0, 0], zoom: 2, pitch: 0, bearing: 0 },
  }));
  manifest.presentation = {
    version: 1,
    sections: [],
    scenes: [],
    content: manifest.chapters.map((c) => ({
      id: `${c.id}:text`,
      chapterId: c.id,
      kind: "text" as const,
      start: 0,
      end: c.narrative.length,
    })),
  };
  render(<StoryViewer manifest={manifest} snapshotMode />);
  expect(await screen.findAllByTestId("guided-group")).toHaveLength(2);
});
