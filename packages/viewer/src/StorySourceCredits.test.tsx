// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { StorySourceCredits } from "./StorySourceCredits.js";
import { publicationAsset } from "./testFixtures.js";
afterEach(cleanup);
it("retains authored attribution and license links without freshness or missing-value furniture", () => {
  const asset = publicationAsset({ attribution: "Field team" });
  asset.provenance.licenseName = "CC BY 4.0";
  asset.provenance.licenseUrl = "https://creativecommons.org/licenses/by/4.0/";
  asset.provenance.sourceUrl = "javascript:alert(1)";
  const { container } = render(<StorySourceCredits assets={[asset]} />);
  expect(screen.getByText("Sources and credits")).toBeTruthy();
  expect(container.textContent).toContain("Field team");
  expect(
    screen.getByRole("link", { name: "CC BY 4.0" }).getAttribute("href"),
  ).toBe(asset.provenance.licenseUrl);
  expect(container.querySelectorAll("a")).toHaveLength(1);
  expect(container.textContent).not.toMatch(/freshness|not provided/i);
});
it("does not add an empty source panel for uploaded images without authored credits", () => {
  const { container } = render(
    <StorySourceCredits assets={[publicationAsset()]} />,
  );
  expect(container.innerHTML).toBe("");
});
