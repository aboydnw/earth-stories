import { describe, expect, it } from "vitest";
import type { ReadinessFinding } from "@earth-stories/publisher/readiness";
import type { StoryProject, ProjectChapter } from "@earth-stories/story-schema";
import { deriveChapterReadiness } from "./chapterReadiness";

const project = {
  chapters: [
    { id: "prose", type: "prose", title: "", narrative: "" },
    {
      id: "image",
      type: "image",
      title: "Image",
      narrative: "",
      sourceId: "photo",
      alt: "",
      caption: "",
    },
    {
      id: "chart",
      type: "chart",
      title: "Chart",
      narrative: "Data",
      sourceId: "table",
      chartType: "bar",
      xColumn: "",
      yColumn: "",
    },
    {
      id: "map",
      type: "map",
      title: "Map",
      narrative: "Map copy",
      sourceId: "geo",
      overlaySourceIds: ["bad"],
      camera: { center: [0, 20], zoom: 1.5, bearing: 0, pitch: 0 },
    },
  ],
  sources: [],
} as unknown as StoryProject;

const finding = (
  value: Partial<ReadinessFinding> & Pick<ReadinessFinding, "id">,
): ReadinessFinding => ({
  area: "chapters",
  severity: "warning",
  message: value.id,
  ...value,
});

describe("deriveChapterReadiness", () => {
  it("uses stable task priority and maps shared resource findings", () => {
    const states = deriveChapterReadiness(project, [
      finding({ id: "chapter-narrative-prose", chapterId: "prose" }),
      finding({
        id: "chapter-title-prose",
        chapterId: "prose",
        severity: "error",
      }),
      finding({ id: "image-alt-image", chapterId: "image" }),
      finding({
        id: "chapter-fields-chart",
        chapterId: "chart",
        severity: "error",
      }),
      finding({
        id: "source-publication-bad",
        area: "data",
        resourceId: "bad",
        severity: "error",
      }),
    ]);
    expect(states.prose?.label).toBe("Add title");
    expect(states.image?.label).toBe("Add alternative text");
    expect(states.chart?.label).toBe("Configure chart axes");
    expect(states.map?.label).toBe("Fix source settings");
  });

  it("returns Ready when no finding applies", () => {
    expect(deriveChapterReadiness(project, []).prose).toEqual({
      tone: "ready",
      label: "Ready",
      findings: [],
    });
  });

  it("prioritizes missing data over title findings", () => {
    const findings = [
      finding({
        id: "chapter-title-map",
        chapterId: "map",
        severity: "error",
      }),
      finding({
        id: "chapter-source-map-missing",
        area: "data",
        chapterId: "map",
        resourceId: "missing",
        severity: "error",
      }),
    ];
    const rail = deriveChapterReadiness(project, findings).map!;
    expect(rail.findings[0]?.id).toBe("chapter-source-map-missing");
  });

  it("maps source-scoped findings to the rail", () => {
    const findings = [
      finding({
        id: "source-publication-bad",
        area: "data",
        resourceId: "bad",
        severity: "error",
      }),
    ];
    const rail = deriveChapterReadiness(project, findings).map!;
    expect(rail.findings[0]?.resourceId).toBe("bad");
  });
});

it("treats only the generated empty-map reference as neutral, preserving publish findings", () => {
  const chapter = {
    ...project.chapters[3]!,
    sourceId: "missing-map",
    overlaySourceIds: [],
  } as ProjectChapter;
  const draft = { ...project, chapters: [chapter] };
  const missing = finding({
    id: "independent-finding-id",
    resourceId: "missing-map",
    chapterId: "map",
    severity: "error",
    area: "data",
  });
  expect(deriveChapterReadiness(draft, [missing]).map?.tone).toBe("pending");
  const narrative = finding({
    id: "chapter-narrative-map",
    chapterId: "map",
    severity: "warning",
  });
  expect(deriveChapterReadiness(draft, [missing, narrative]).map).toMatchObject(
    { tone: "pending", findings: [narrative] },
  );
  const blocker = finding({
    id: "chapter-title-map",
    chapterId: "map",
    severity: "error",
  });
  expect(deriveChapterReadiness(draft, [missing, blocker]).map?.tone).toBe(
    "error",
  );
  expect(missing.severity).toBe("error");
  expect(
    deriveChapterReadiness(
      {
        ...draft,
        chapters: [{ ...chapter, sourceId: "deleted-data" } as ProjectChapter],
      },
      [
        finding({
          ...missing,
          id: "chapter-source-map-deleted-data",
          resourceId: "deleted-data",
        }),
      ],
    ).map?.tone,
  ).toBe("error");
});

it.each([
  ["image", "Add an image before publishing"],
  ["chart", "Choose chart data before publishing"],
])("keeps a new %s pending but preserves real errors", (type, label) => {
  const chapter = {
    ...project.chapters.find((chapter) => chapter.type === type)!,
    sourceId: `missing-${type}`,
  } as ProjectChapter;
  const draft = { ...project, chapters: [chapter] };
  const missing = finding({
    id: `chapter-source-${type}`,
    chapterId: type,
    resourceId: `missing-${type}`,
    area: "data",
    severity: "error",
  });
  expect(deriveChapterReadiness(draft, [missing])[type]).toMatchObject({
    tone: "pending",
    label,
  });
  const blocker = finding({
    id: `chapter-title-${type}`,
    chapterId: type,
    severity: "error",
  });
  expect(deriveChapterReadiness(draft, [missing, blocker])[type]?.tone).toBe(
    "error",
  );
  expect(
    deriveChapterReadiness(
      {
        ...draft,
        chapters: [{ ...chapter, sourceId: "deleted" } as ProjectChapter],
      },
      [{ ...missing, resourceId: "deleted" }],
    )[type]?.tone,
  ).toBe("error");
  expect(missing.severity).toBe("error");
});
