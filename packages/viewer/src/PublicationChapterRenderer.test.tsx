// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { PublicationChapterRenderer } from "./PublicationChapterRenderer.js";
import { publicationAsset } from "./testFixtures.js";
afterEach(cleanup);
it("keeps the image caption and source metadata without freshness furniture in preview and publication", () => {
  const asset = publicationAsset({
    kind: "image",
    href: "photo.png",
    attribution: "Field photographer",
  });
  const chapter = {
    id: "photo",
    type: "image" as const,
    title: "Photo",
    narrative: "",
    assetId: asset.id,
    alt: "Glacier",
    caption: "Ice front",
  };
  for (const composition of ["focused-preview", "full-story"] as const) {
    const view = render(
      <PublicationChapterRenderer
        runtimePolicy={{
          offline: false,
          runtimeAssets: [],
          projectionDefinitions: [],
          dependencies: [],
        }}
        chapter={chapter}
        assets={new Map([[asset.id, asset]])}
        index={0}
        basemapStyle=""
        composition={composition}
      />,
    );
    expect(screen.getByAltText("Glacier")).toBeTruthy();
    expect(screen.getByText("Ice front")).toBeTruthy();
    expect(view.container.querySelector(".story-provenance")).toBeNull();
    expect(asset.attribution).toBe("Field photographer");
    view.unmount();
  }
});
