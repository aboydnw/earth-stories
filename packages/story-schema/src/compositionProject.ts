import { usesScientificMaps } from "./scientificMaps.js";
import { usesManualStorytelling } from "./manualStorytelling.js";
import { z } from "zod";
import type { ContentBinding } from "./contentBindings.js";
import {
  artworkChapterSchema,
  storyProjectV4Schema,
  type ProjectChapter,
  type StoryProject,
} from "./project.js";

type Media<C> = C extends { type: "prose" }
  ? never
  : C extends ProjectChapter
    ? Omit<C, "id" | "title" | "narrative">
    : never;
export type ContentBlock =
  | { id: string; kind: "text"; markdown: string }
  | { id: string; kind: "media"; media: Media<ProjectChapter> };
export type ChapterGroup = {
  id: string;
  title: string;
  preset: ProjectChapter["type"];
  contentIds: string[];
};
export type ComposedProject = Omit<
  StoryProject,
  "schema" | "chapters" | "contentBindings"
> & {
  schema:
    | "earth-stories/project/v5"
    | "earth-stories/project/v6"
    | "earth-stories/project/v7";
  content: ContentBlock[];
  chapters: ChapterGroup[];
};

/** IDs are independent of wording, so ordinary content edits retain placements. */
export function contentForChapter(
  chapter: ProjectChapter,
  binding?: ContentBinding,
): ContentBlock[] {
  const { id, title: _title, narrative, ...media } = chapter;
  const content: ContentBlock[] = [
    { id: `${id}:text`, kind: "text", markdown: narrative },
  ];
  if (media.type !== "prose")
    content.push({ id: `${id}:media`, kind: "media", media });
  if (!binding) return content;
  if (
    !binding.blocks.some((b) => b.kind === "text") ||
    binding.blocks.filter((b) => b.kind === "media").length !==
      (chapter.type === "prose" ? 0 : 1) ||
    binding.blocks.some(
      (b, i) =>
        b.kind === "media" &&
        (b.length !== 0 || i !== binding.blocks.length - 1),
    )
  )
    throw Error(
      "Content boundaries must preserve every text and media item once in reading order.",
    );
  if (
    binding.blocks
      .filter((b) => b.kind === "text")
      .reduce((n, b) => n + b.length, 0) !== narrative.length
  )
    throw new Error("Text boundaries need reconciliation after this edit.");
  let offset = 0;
  return binding.blocks.map((b) => {
    if (b.kind === "media") {
      if (media.type === "prose")
        throw new Error("Missing media for content binding.");
      return { id: b.id, kind: "media", media };
    }
    const markdown = narrative.slice(offset, offset + b.length);
    offset += b.length;
    return { id: b.id, kind: "text", markdown };
  });
}

// Lazy construction avoids a schema initialization cycle with the legacy parser.
export const composedProjectSchema: z.ZodType<ComposedProject> = z.lazy(() => {
  const media = z.union(
    artworkChapterSchema.options
      .filter((s) => s.shape.type.value !== "prose")
      .map((s) => {
        const { id, title, narrative, ...shape } = s.shape;
        return z.object(shape).strict();
      }),
  );
  const { contentBindings, ...fields } = storyProjectV4Schema.shape;
  return z
    .object({
      ...fields,
      schema: z.enum([
        "earth-stories/project/v5",
        "earth-stories/project/v6",
        "earth-stories/project/v7",
      ]),
      chapters: z
        .array(
          z
            .object({
              id: z.string().min(1),
              title: z.string(),
              preset: z.enum([
                "prose",
                "map",
                "scrolly",
                "image",
                "chart",
                "video",
                "flyover",
                "illustrated",
              ]),
              contentIds: z.array(z.string().min(1)).min(1),
            })
            .strict(),
        )
        .min(1),
      content: z.array(
        z.discriminatedUnion("kind", [
          z
            .object({
              id: z.string().min(1),
              kind: z.literal("text"),
              markdown: z.string(),
            })
            .strict(),
          z
            .object({ id: z.string().min(1), kind: z.literal("media"), media })
            .strict(),
        ]),
      ),
    })
    .strict()
    .superRefine((project, ctx) => {
      if (
        usesScientificMaps(project) &&
        project.schema !== "earth-stories/project/v7"
      )
        ctx.addIssue({
          code: "custom",
          path: ["schema"],
          message: "Scientific map fields require project v7",
        });
      const blocks = new Map(project.content.map((b) => [b.id, b]));
      const owners = new Set<string>();
      const chapterIds = new Set<string>();
      if (blocks.size !== project.content.length)
        ctx.addIssue({ code: "custom", message: "Content IDs must be unique" });
      for (const chapter of project.chapters) {
        if (chapterIds.has(chapter.id))
          ctx.addIssue({
            code: "custom",
            message: "Chapter IDs must be unique",
          });
        chapterIds.add(chapter.id);
        let textCount = 0;
        const mediaTypes: string[] = [];
        for (const id of chapter.contentIds) {
          const block = blocks.get(id);
          if (!block || owners.has(id))
            ctx.addIssue({
              code: "custom",
              message: "Each content block must belong to exactly one chapter",
            });
          owners.add(id);
          if (block?.kind === "text") textCount++;
          if (block?.kind === "media") mediaTypes.push(block.media.type);
        }
        if (
          !textCount ||
          (chapter.preset === "prose"
            ? mediaTypes.length !== 0
            : mediaTypes.length !== 1 || mediaTypes[0] !== chapter.preset)
        )
          ctx.addIssue({
            code: "custom",
            message: "Chapter preset must match its content",
          });
      }
      if (project.content.some((b) => !owners.has(b.id)))
        ctx.addIssue({
          code: "custom",
          message: "Unowned content cannot be discarded",
        });
    });
}) as z.ZodType<ComposedProject>;

/** Canonical disk format. No duplicate chapter narrative/media is serialized. */
export function toComposedProject(input: StoryProject): ComposedProject {
  const { contentBindings, ...project } = storyProjectV4Schema.parse(input);
  const blocksFor = (c: ProjectChapter) =>
    contentForChapter(
      c,
      contentBindings?.find((b) => b.chapterId === c.id),
    );
  return composedProjectSchema.parse({
    ...project,
    schema: usesScientificMaps(project)
      ? "earth-stories/project/v7"
      : usesManualStorytelling(project)
        ? "earth-stories/project/v6"
        : "earth-stories/project/v5",
    content: project.chapters.flatMap(blocksFor),
    chapters: project.chapters.map((c) => ({
      id: c.id,
      title: c.title,
      preset: c.type,
      contentIds: blocksFor(c).map((b) => b.id),
    })),
  });
}

/** Lossless authoring projection for established chapter controls and services. */
export function fromComposedProject(input: ComposedProject): StoryProject {
  const { content, chapters, ...project } = composedProjectSchema.parse(input);
  const blocks = new Map(content.map((b) => [b.id, b]));
  const bindings: ContentBinding[] = chapters
    .map((c) => ({
      chapterId: c.id,
      blocks: c.contentIds.map((id) => {
        const b = blocks.get(id)!;
        return {
          id,
          kind: b.kind,
          length: b.kind === "text" ? b.markdown.length : 0,
        };
      }),
    }))
    .filter(
      (b) =>
        b.blocks.length !==
          (chapters.find((c) => c.id === b.chapterId)!.preset === "prose"
            ? 1
            : 2) ||
        b.blocks.some(
          (item, i) =>
            item.id !== `${b.chapterId}:${i === 0 ? "text" : "media"}`,
        ),
    );
  return storyProjectV4Schema.parse({
    ...project,
    ...(bindings.length ? { contentBindings: bindings } : {}),
    schema: "earth-stories/project/v4",
    chapters: chapters.map((c) => {
      const owned = c.contentIds.map((id) => blocks.get(id)!);
      const media = owned.find((b) => b.kind === "media");
      return {
        ...(media?.kind === "media" ? media.media : { type: "prose" }),
        id: c.id,
        title: c.title,
        narrative: owned
          .flatMap((b) => (b.kind === "text" ? [b.markdown] : []))
          .join(""),
      };
    }),
  });
}
