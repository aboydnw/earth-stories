// @vitest-environment jsdom
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import { afterEach, it, expect, vi } from "vitest";
import { GenerationResult } from "./GenerationResult";
import { EarthStoriesProvider } from "@earth-stories/ui";
import { artworkReviewFixture } from "./artworkReviewFixtures";
afterEach(cleanup);
it("requires explicit acknowledgement and clears it when selection changes", () => {
  const { job } = artworkReviewFixture();
  job.workflow = {
    phase: "complete",
    scenesComplete: 1,
    sceneCount: 1,
    reviewStatus: "incomplete",
    reviewedDigest: job.candidate!.digest,
    findings: [],
    notes: ["Mobile could not be inspected"],
    calls: 4,
    usage: {},
    unknownUsage: 1,
  };
  const accept = vi.fn();
  const ui = (j: typeof job) => (
    <EarthStoriesProvider>
      <GenerationResult
        job={j}
        accepting={false}
        onAccept={accept}
        onEditInstructions={() => {}}
      />
    </EarthStoriesProvider>
  );
  const { rerender } = render(ui(job));
  const button = screen.getByRole("button", {
    name: "Apply with these review notes",
  }) as HTMLButtonElement;
  expect(button.disabled).toBe(true);
  fireEvent.click(screen.getByRole("checkbox"));
  fireEvent.click(button);
  expect(accept).toHaveBeenCalledWith(true);
  rerender(
    ui({ ...job, candidate: { ...job.candidate!, digest: "c".repeat(64) } }),
  );
  expect((screen.getByRole("checkbox") as HTMLInputElement).checked).toBe(
    false,
  );
});
