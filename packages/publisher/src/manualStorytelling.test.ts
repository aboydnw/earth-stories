import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  parseStoryProject,
  parsePublicationManifest,
} from "@earth-stories/story-schema";
import { compileProject } from "./compile.js";
const fixture = () =>
  JSON.parse(readFileSync("fixtures/field-notes/story.json", "utf8"));
describe("manual storytelling contracts", () => {
  it("round trips Article, widths and local styles without changing shared sources", () => {
    const input = fixture();
    input.schema = "earth-stories/project/v4";
    input.publication.theme = "article";
    const map = input.chapters.find((c: any) => c.type === "map");
    map.layout = { width: "full" };
    map.layerOverrides = {
      [map.sourceId]: { presentation: { color: "#123456" }, visible: false },
    };
    const project = parseStoryProject(input);
    const output = parsePublicationManifest(compileProject(project));
    expect(output.publication.theme).toBe("article");
    expect(output.chapters.find((c) => c.id === map.id)).toMatchObject({
      layout: map.layout,
      layerOverrides: map.layerOverrides,
    });
    expect(project.sources).toEqual(parseStoryProject(fixture()).sources);
    expect(
      project.chapters.find((c) => c.id === map.id)?.layerOverrides,
    ).toEqual(map.layerOverrides);
    expect(output.schema).toBe("earth-stories/publication/v5");
    expect(compileProject(project).build.id).toBe(output.build.id);
  });
  it("preserves legacy appearance and IDs during migration", () => {
    const input = fixture();
    const project = parseStoryProject(input);
    expect(project.schema).toBe("earth-stories/project/v4");
    expect(project.publication.theme).toBe(input.publication.theme);
    expect(project.chapters.map((c) => c.id)).toEqual(
      input.chapters.map((c: any) => c.id),
    );
    expect(project.chapters.every((c) => !("layout" in c))).toBe(true);
  });
  it("rejects local styling of a source not used by the chapter", () => {
    const input = fixture();
    input.schema = "earth-stories/project/v4";
    input.chapters.find((c: any) => c.type === "map").layerOverrides = {
      missing: { visible: false },
    };
    expect(() => parseStoryProject(input)).toThrow(/layer/i);
  });
});

it("keeps authored map captions through compilation", () => {
  const input = fixture();
  input.schema = "earth-stories/project/v4";
  const map = input.chapters.find((c: any) => c.type === "map");
  map.caption = "Boundary observations, with sources below.";
  expect(
    compileProject(input).chapters.find((c) => c.id === map.id),
  ).toMatchObject({ caption: map.caption });
});

it("validates compiled override references too", () => {
  const output = compileProject(fixture());
  const chapter = output.chapters.find((c) => c.type === "map")!;
  chapter.layerOverrides = { missing: { visible: false } };
  expect(() => parsePublicationManifest(output)).toThrow(/layer/i);
});

it("preserves manual fields in normalized persistence and requires a new reader version", async () => {
  const { toComposedProject, fromComposedProject } =
    await import("@earth-stories/story-schema");
  const input = parseStoryProject(fixture());
  input.publication.theme = "article";
  const map = input.chapters.find((c) => c.type === "map")!;
  map.layout = { width: "full" };
  map.layerOverrides = { [map.sourceId]: { presentation: { opacity: 0.4 } } };
  const stored = toComposedProject(input);
  expect(stored.schema).toBe("earth-stories/project/v6");
  const restored = fromComposedProject(stored);
  expect(restored.chapters).toEqual(input.chapters);
  const publication = compileProject(restored);
  expect(publication.schema).toBe("earth-stories/publication/v5");
  expect(() =>
    parsePublicationManifest({
      ...publication,
      schema: "earth-stories/publication/v4",
    }),
  ).toThrow(/require publication v5/);
});
