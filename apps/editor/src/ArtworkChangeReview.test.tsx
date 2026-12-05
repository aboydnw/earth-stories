// @vitest-environment jsdom
import { cleanup, render, screen, fireEvent } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { EarthStoriesProvider } from "@earth-stories/ui";
import { artworkReviewFixture } from "./artworkReviewFixtures";
import { ArtworkChangeReview } from "./ArtworkChangeReview";
afterEach(cleanup);
it("shows the exact before/after artwork and selects an indivisible change", () => {
  const { source, job } = artworkReviewFixture(),
    onSelect = vi.fn();
  render(
    <EarthStoriesProvider>
      <ArtworkChangeReview
        job={job}
        source={source}
        pending={false}
        onSelect={onSelect}
      />
    </EarthStoriesProvider>,
  );
  expect(screen.getByText("Before")).toBeTruthy();
  expect(screen.getByText("After this change")).toBeTruthy();
  fireEvent.click(screen.getByRole("checkbox"));
  expect(onSelect).toHaveBeenCalledWith([]);
  expect(
    screen
      .getByRole("link", { name: /Preview this change/ })
      .getAttribute("href"),
  ).toContain("#opening");
});
it("keeps supporting text visible and disables selection while pending", () => {
  const { source, job } = artworkReviewFixture();
  job.artworkChanges!.groups[0]!.textEdits = [
    {
      chapterId: "opening",
      before: "original",
      after: "illustrated",
      reason: "Connect the artwork",
      visualChapterId: "opening",
    },
  ];
  render(
    <EarthStoriesProvider>
      <ArtworkChangeReview
        job={job}
        source={source}
        pending
        onSelect={() => {}}
      />
    </EarthStoriesProvider>,
  );
  expect((screen.getByRole("checkbox") as HTMLInputElement).disabled).toBe(
    true,
  );
  expect(screen.getByText("Before: original")).toBeTruthy();
  expect(screen.getByText("After: illustrated")).toBeTruthy();
});
