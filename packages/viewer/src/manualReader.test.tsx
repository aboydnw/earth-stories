// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { compileProject } from "@earth-stories/publisher";
import { StoryViewer } from "./StoryViewer.js";
import { resolveMapAsset } from "./resolveMapAppearance.js";
const manifest = () =>
  compileProject(
    JSON.parse(readFileSync("fixtures/field-notes/story.json", "utf8")),
  );
it("Article has an authored masthead without stock or empty copy", () => {
  const m = manifest();
  m.publication.theme = "article";
  m.metadata.author = null;
  m.metadata.description = "";
  m.chapters = m.chapters.filter((c) => c.type === "prose");
  const html = renderToStaticMarkup(<StoryViewer manifest={m} />);
  expect(html).not.toContain("A geospatial field story");
  expect(html).not.toContain("Independent publication");
  expect(html).not.toContain("story-deck");
  m.publication.theme = "editorial";
  expect(renderToStaticMarkup(<StoryViewer manifest={m} />)).toContain(
    "A geospatial field story",
  );
});
it("resolves local styles and visibility without mutating shared assets", () => {
  const asset = manifest().assets[0]!;
  const original = structuredClone(asset);
  expect(
    resolveMapAsset(asset, {
      [asset.id]: { presentation: { color: "#123456" } },
    })?.presentation.color,
  ).toBe("#123456");
  expect(resolveMapAsset(asset, { [asset.id]: { visible: false } })).toBeNull();
  expect(resolveMapAsset(asset, undefined)).toBe(asset);
  expect(asset).toEqual(original);
});
