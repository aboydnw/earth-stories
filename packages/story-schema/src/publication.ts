import { publishedRasterTimelineSchema } from "./rasterTimeline.js";
import { usesScientificMaps } from "./scientificMaps.js";
import { mapLayerIds } from "./manualStorytelling.js";
import { usesManualStorytelling } from "./manualStorytelling.js";
import { publicationPresentationSchema } from "./publicationComposition.js";
import {
  publicationVisualAccentsSchema,
  validateVisualAccents,
} from "./visualAccents.js";
import {
  publicationVisualSequencesSchema,
  validateVisualSequences,
} from "./visualSequences.js";
import { readerPaletteSchema, publicationSceneSchema } from "./illustration.js";
import { z } from "zod";
import { COLORMAP_NAMES } from "./colormaps.js";
import {
  cameraSchema,
  chapterLayoutSchema,
  layerOverridesSchema,
  chartSeriesSchema,
  createDefaultSourceProvenance,
  flyoverKeyframeSchema,
  sourceProvenanceSchema,
} from "./project.js";

const httpUrlSchema = z
  .string()
  .url()
  .refine((value) => {
    const url = new URL(value);
    return (
      (url.protocol === "http:" || url.protocol === "https:") &&
      !url.username &&
      !url.password
    );
  }, "Use an HTTP or HTTPS URL");

const geolibreContinuationSchema = z.object({
  kind: z.literal("geolibre"),
  label: z.literal("Open in GeoLibre"),
  href: z
    .string()
    .url()
    .refine((value) => {
      const url = new URL(value);
      return (
        url.protocol === "https:" &&
        url.hostname === "web.geolibre.app" &&
        !url.username &&
        !url.password &&
        Boolean(url.searchParams.get("url"))
      );
    }, "Use a credential-free GeoLibre HTTPS project URL"),
  projectHref: z.literal("explore/story.geolibre.json"),
});

export const publicationAssetSchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1),
  kind: z.enum([
    "geojson",
    "pmtiles",
    "cog",
    "xyz",
    "geoparquet",
    "image",
    "csv",
    "zarr",
    "trajectory",
    "copc",
  ]),
  delivery: z.enum(["included", "connected"]),
  href: z.string().min(1),
  attribution: z.string().nullable(),
  provenance: sourceProvenanceSchema.default(createDefaultSourceProvenance),
  sizeBytes: z.number().int().nonnegative().nullable(),
  tileType: z.enum(["raster", "vector"]).nullable(),
  presentation: z.object({
    opacity: z.number().min(0).max(1),
    color: z.string().regex(/^#[0-9a-f]{6}$/i),
    strokeColor: z.string().regex(/^#[0-9a-f]{6}$/i),
    radius: z.number().min(1).max(40),
    sourceLayer: z.string().nullable(),
    rasterBand: z.number().int().positive(),
    rescale: z.tuple([z.number(), z.number()]).nullable(),
    colormap: z.enum(COLORMAP_NAMES),
    colormapReversed: z.boolean().default(false),
    legendTitle: z.string(),
    legendVisible: z.boolean(),
    symbolProperty: z.string().nullable(),
    categoryColors: z.record(z.string(), z.string().regex(/^#[0-9a-f]{6}$/i)),
    categoryLabels: z.record(z.string(), z.string().max(200)).optional(),
    rasterMode: z.enum(["auto", "continuous", "categorical"]).optional(),
    filterProperty: z.string().nullable(),
    filterValue: z.string().nullable(),
  }),
  zarr: z
    .object({
      variable: z.string().min(1),
      selection: z.record(z.string(), z.number().int().nonnegative()),
      timeDimension: z.string().nullable(),
      timesteps: z.array(
        z.object({ label: z.string(), index: z.number().int().nonnegative() }),
      ),
      geozarr: z
        .object({
          dimensions: z.tuple([z.string(), z.string()]),
          transform: z.tuple([
            z.number(),
            z.number(),
            z.number(),
            z.number(),
            z.number(),
            z.number(),
          ]),
          shape: z.tuple([
            z.number().int().positive(),
            z.number().int().positive(),
          ]),
          crs: z.string(),
        })
        .nullable(),
    })
    .nullable(),
  cog: z
    .object({
      epsg: z.number().int().positive(),
      definition: z.string().min(1),
    })
    .nullable()
    .default(null),
  trajectory: z.object({ trailLength: z.number().positive() }).nullable(),
  copc: z
    .object({
      colorMode: z.enum(["elevation", "intensity", "classification", "rgb"]),
      pointSize: z.number().min(1).max(10),
    })
    .nullable(),
});

const publicationChapterBaseSchema = z.object({
  id: z.string().min(1),
  title: z.string(),
  narrative: z.string(),
  layout: chapterLayoutSchema.optional(),
  layerOverrides: layerOverridesSchema.optional(),
});

export const legacyPublicationChapterSchema = z.discriminatedUnion("type", [
  publicationChapterBaseSchema.extend({ type: z.literal("prose") }),
  publicationChapterBaseSchema.extend({
    type: z.literal("map"),
    caption: z.string().optional(),
    camera: cameraSchema,
    assetId: z.string().min(1),
    overlayAssetIds: z.array(z.string().min(1)),
    transition: z.enum(["fly-to", "instant"]),
    temporalPosition: z.number().min(0).max(1).optional(),
    rasterTimeline: publishedRasterTimelineSchema.optional(),
  }),
  publicationChapterBaseSchema.extend({
    type: z.literal("scrolly"),
    tourId: z.string().min(1).optional(),
    caption: z.string().optional(),
    camera: cameraSchema,
    assetId: z.string().min(1),
    overlayAssetIds: z.array(z.string().min(1)),
    transition: z.enum(["fly-to", "instant"]),
    overlayPosition: z.enum(["left", "right", "below"]),
    temporalPosition: z.number().min(0).max(1).optional(),
    rasterTimeline: publishedRasterTimelineSchema.optional(),
  }),
  publicationChapterBaseSchema.extend({
    type: z.literal("image"),
    assetId: z.string().min(1),
    alt: z.string(),
    caption: z.string(),
  }),
  publicationChapterBaseSchema.extend({
    type: z.literal("chart"),
    assetId: z.string().min(1),
    series: chartSeriesSchema.default({ kind: "table" }),
    chartType: z.enum(["bar", "line"]),
    xColumn: z.string(),
    yColumn: z.string(),
    yColumns: z.array(z.string().min(1)),
    seriesColumn: z.string().nullable(),
    xLabel: z.string(),
    yLabel: z.string(),
    yScale: z.enum(["linear", "log"]),
    xMin: z.union([z.number(), z.string()]).nullable(),
    xMax: z.union([z.number(), z.string()]).nullable(),
  }),
  publicationChapterBaseSchema.extend({
    type: z.literal("video"),
    provider: z.enum(["youtube", "vimeo"]),
    videoId: z.string().min(1),
    originalUrl: httpUrlSchema,
  }),
  publicationChapterBaseSchema.extend({
    type: z.literal("flyover"),
    caption: z.string().optional(),
    assetId: z.string().min(1).nullable(),
    overlayAssetIds: z.array(z.string().min(1)),
    keyframes: z.array(flyoverKeyframeSchema).min(2),
    scrollLength: z.number().min(0.5).max(5),
  }),
]);

export const publicationChapterSchema = z.discriminatedUnion("type", [
  ...legacyPublicationChapterSchema.options,
  publicationChapterBaseSchema
    .extend({
      type: z.literal("illustrated"),
      alt: z.string(),
      caption: z.string().default(""),
      scene: publicationSceneSchema,
    })
    .strict(),
]);

const sha256Schema = z.string().regex(/^[a-f0-9]{64}$/);
const requirementSchema = z.enum(["network", "cors", "byte-ranges"]);
const dependencyBaseFields = {
  id: z.string().min(1),
  owner: z.object({
    type: z.enum(["basemap", "source", "chapter", "runtime"]),
    id: z.string().min(1),
  }),
  locator: z.string().min(1),
  estimatedBytes: z.number().int().nonnegative().nullable(),
};

const includedDependencySchema = z.object({
  ...dependencyBaseFields,
  delivery: z.literal("included"),
  materialization: z.enum(["copy-local", "download-file", "bundle-runtime"]),
  requirements: z.array(z.literal("byte-ranges")),
  sha256: sha256Schema,
});

const connectedDependencySchema = z
  .object({
    ...dependencyBaseFields,
    delivery: z.literal("connected"),
    materialization: z.literal("none"),
    requirements: z.array(requirementSchema),
  })
  .refine(({ requirements }) => requirements.includes("network"), {
    message: "Connected dependencies must require network access",
    path: ["requirements"],
  });

const unsupportedDependencySchema = z.object({
  ...dependencyBaseFields,
  delivery: z.literal("unsupported"),
  materialization: z.literal("none"),
  requirements: z.array(requirementSchema),
  reason: z.string().trim().min(1),
});

export const publicationDependencySchema = z.discriminatedUnion("delivery", [
  includedDependencySchema,
  connectedDependencySchema,
  unsupportedDependencySchema,
]);

export const publicationConnectivitySchema = z.intersection(
  z.object({
    requested: z.enum(["connected", "portable", "custom", "offline"]),
  }),
  z.discriminatedUnion("state", [
    z.object({ state: z.literal("pending") }),
    z.object({
      state: z.literal("verified"),
      verified: z.enum(["connected", "offline"]),
    }),
    z.object({ state: z.literal("failed"), reasonCode: z.string().min(1) }),
  ]),
);

export const publicationBasemapSchema = z.discriminatedUnion("delivery", [
  z.object({
    delivery: z.literal("connected"),
    id: z.string().min(1),
    label: z.string().min(1),
    styleUrl: httpUrlSchema,
    attribution: z.string().nullable(),
  }),
  z.object({
    delivery: z.literal("included"),
    id: z.string().min(1),
    label: z.string().min(1),
    styleHref: z.string().min(1),
    attribution: z.string().nullable(),
  }),
]);

const buildSchema = z.object({
  id: z.string().min(1),
  projectId: z.string().min(1),
  projectDigest: sha256Schema,
  runtimeVersion: z.string().min(1),
  dependencyDigests: z
    .array(z.object({ id: z.string().min(1), sha256: sha256Schema }))
    .default([]),
});

const publicationManifestSharedFields = {
  build: buildSchema,
  metadata: z.object({
    title: z.string().min(1),
    description: z.string(),
    author: z.string().nullable(),
  }),
  assets: z.array(publicationAssetSchema),
  chapters: z.array(legacyPublicationChapterSchema).min(1),
  externalDependencies: z.array(
    z.object({
      resourceId: z.string().min(1),
      href: z.string().min(1),
      requirements: z.array(z.enum(["network", "cors", "byte-ranges"])),
    }),
  ),
  hostingRequirements: z.array(z.enum(["static-http", "cors", "byte-ranges"])),
  continuations: z.array(geolibreContinuationSchema).default([]),
};

export const publicationManifestV1Schema = z.object({
  schema: z.literal("earth-stories/publication/v1"),
  ...publicationManifestSharedFields,
  publication: z.object({
    profile: z.enum(["connected", "portable", "custom"]),
    theme: z.enum(["cng", "editorial", "atlas"]),
    atmosphere: z.enum(["none", "sea", "ice"]).optional(),
  }),
  basemap: z.object({
    id: z.string().min(1),
    label: z.string().min(1),
    styleUrl: httpUrlSchema,
    attribution: z.string().nullable(),
  }),
});

const publicationManifestV2BaseSchema = z.object({
  schema: z.literal("earth-stories/publication/v2"),
  ...publicationManifestSharedFields,
  publication: z.object({
    profile: z.enum(["connected", "portable", "custom", "offline"]),
    theme: z.enum(["cng", "editorial", "atlas"]),
    atmosphere: z.enum(["none", "sea", "ice"]).optional(),
  }),
  basemap: publicationBasemapSchema,
  connectivity: publicationConnectivitySchema,
  dependencies: z.array(publicationDependencySchema),
  projectionDefinitions: z
    .array(
      z.object({
        epsg: z.number().int().positive(),
        definition: z.string().min(1),
      }),
    )
    .default([]),
  runtimeAssets: z
    .array(
      z.object({
        id: z.string().min(1),
        href: z.string().min(1),
        sha256: sha256Schema,
      }),
    )
    .default([]),
});
function publicationPolicy(
  manifest: Omit<
    z.infer<typeof publicationManifestV2BaseSchema>,
    "schema" | "chapters"
  >,
  context: z.RefinementCtx,
) {
  if (manifest.connectivity.requested !== manifest.publication.profile)
    context.addIssue({
      code: "custom",
      path: ["connectivity", "requested"],
      message: "Connectivity request must match the publication profile",
    });
  if (
    manifest.connectivity.state === "verified" &&
    ((manifest.connectivity.requested === "offline" &&
      manifest.connectivity.verified !== "offline") ||
      (manifest.connectivity.requested !== "offline" &&
        manifest.connectivity.verified === "offline"))
  )
    context.addIssue({
      code: "custom",
      path: ["connectivity", "verified"],
      message: "Verified connectivity contradicts the requested profile",
    });
  if (
    manifest.publication.profile === "offline" ||
    manifest.connectivity.requested === "offline"
  ) {
    const invalid = manifest.dependencies.find(
      ({ delivery }) => delivery !== "included",
    );
    if (invalid)
      context.addIssue({
        code: "custom",
        path: ["dependencies"],
        message: `Offline manifests may contain only included dependencies; ${invalid.id} is ${invalid.delivery}`,
      });
    if (manifest.externalDependencies.length)
      context.addIssue({
        code: "custom",
        path: ["externalDependencies"],
        message: "Offline manifests cannot contain external dependencies",
      });
    if (manifest.basemap.delivery !== "included")
      context.addIssue({
        code: "custom",
        path: ["basemap"],
        message: "Offline manifests require an included basemap",
      });
    if (manifest.assets.some(({ delivery }) => delivery === "connected"))
      context.addIssue({
        code: "custom",
        path: ["assets"],
        message: "Offline manifests cannot contain connected assets",
      });
  }
}
export const publicationManifestV2Schema =
  publicationManifestV2BaseSchema.superRefine(publicationPolicy);

export const publicationManifestV3Schema = publicationManifestV2BaseSchema
  .extend({
    schema: z.literal("earth-stories/publication/v3"),
    chapters: z.array(publicationChapterSchema).min(1),
    visualSequences: publicationVisualSequencesSchema.optional(),
    visualAccents: publicationVisualAccentsSchema.optional(),
    publication: publicationManifestV2BaseSchema.shape.publication.extend({
      palette: readerPaletteSchema.optional(),
    }),
  })
  .superRefine(publicationPolicy)
  .superRefine((manifest, context) => {
    for (const message of validateVisualAccents(
      manifest.chapters,
      manifest.visualAccents,
      manifest.visualSequences,
    ))
      context.addIssue({ code: "custom", path: ["visualAccents"], message });
    for (const message of validateVisualSequences(
      manifest.chapters,
      manifest.visualSequences,
    ))
      context.addIssue({ code: "custom", path: ["visualSequences"], message });
    const assets = new Map(manifest.assets.map((asset) => [asset.id, asset]));
    const scenes = [
      ...manifest.chapters.flatMap((chapter, index) =>
        chapter.type === "illustrated"
          ? [{ scene: chapter.scene, path: ["chapters", index, "scene"] }]
          : [],
      ),
      ...(manifest.visualSequences ?? []).map((sequence, index) => ({
        scene: sequence.scene,
        path: ["visualSequences", index, "scene"],
      })),
      ...(manifest.visualAccents ?? []).map((accent, index) => ({
        scene: accent.scene,
        path: ["visualAccents", index, "scene"],
      })),
    ];
    for (const { scene, path } of scenes)
      for (const layer of scene.layers)
        if (
          layer.kind === "image" &&
          assets.get(layer.assetId)?.kind !== "image"
        )
          context.addIssue({
            code: "custom",
            path,
            message:
              "Illustration layers must reference an included image asset",
          });
  });

/** V4 adds resolved presentation while retaining all earlier publication policy. */
export const publicationManifestV4Schema = z
  .object({
    ...publicationManifestV3Schema.shape,
    schema: z.enum([
      "earth-stories/publication/v3",
      "earth-stories/publication/v4",
      "earth-stories/publication/v5",
      "earth-stories/publication/v6",
    ]),
    publication: publicationManifestV3Schema.shape.publication.extend({
      theme: z.enum(["cng", "editorial", "atlas", "article"]),
    }),
    presentation: publicationPresentationSchema.optional(),
  })
  .superRefine((manifest, ctx) => {
    if (
      usesScientificMaps(manifest) &&
      manifest.schema !== "earth-stories/publication/v6"
    )
      ctx.addIssue({
        code: "custom",
        path: ["schema"],
        message: "Scientific map fields require publication v6",
      });
    if (
      usesManualStorytelling(manifest) &&
      ![
        "earth-stories/publication/v5",
        "earth-stories/publication/v6",
      ].includes(manifest.schema)
    )
      ctx.addIssue({
        code: "custom",
        path: ["schema"],
        message: "Manual storytelling fields require publication v5",
      });
    manifest.chapters.forEach((chapter, index) => {
      if (
        (chapter.type === "map" || chapter.type === "scrolly") &&
        chapter.rasterTimeline
      ) {
        const t = chapter.rasterTimeline;
        if (
          t.frames.find((f) => f.id === t.initialFrameId)?.assetId !==
          chapter.assetId
        )
          ctx.addIssue({
            code: "custom",
            path: ["chapters", index, "rasterTimeline"],
            message: "Initial raster must match the primary asset",
          });
        for (const frame of t.frames)
          if (
            manifest.assets.find((a) => a.id === frame.assetId)?.kind !==
              "cog" ||
            chapter.overlayAssetIds.includes(frame.assetId)
          )
            ctx.addIssue({
              code: "custom",
              path: ["chapters", index, "rasterTimeline"],
              message:
                "Timeline frames must reference COG assets and cannot also be overlays",
            });
      }

      const ids = new Set(mapLayerIds(chapter));
      for (const id of Object.keys(chapter.layerOverrides ?? {}))
        if (
          !(
            chapter.type === "map" ||
            chapter.type === "scrolly" ||
            chapter.type === "flyover"
          ) ||
          !ids.has(id)
        )
          ctx.addIssue({
            code: "custom",
            path: ["chapters", index, "layerOverrides", id],
            message: "Layer overrides must reference a layer used by this map",
          });
    });
    const { presentation, ...legacy } = manifest;
    const old = publicationManifestV3Schema.safeParse({
      ...legacy,
      schema: "earth-stories/publication/v3",
      publication: { ...manifest.publication, theme: "cng" },
    });
    if (!old.success)
      for (const issue of old.error.issues) ctx.addIssue({ ...issue });
    const p = manifest.presentation;
    if (!p) return;
    if (manifest.schema === "earth-stories/publication/v3")
      ctx.addIssue({
        code: "custom",
        message: "Composed presentation requires publication v4",
      });
    const chapters = new Map(manifest.chapters.map((c) => [c.id, c]));
    const blocks = new Map(p.content.map((c) => [c.id, c]));
    const scenes = new Map(p.scenes.map((s) => [s.id, s]));
    if (blocks.size !== p.content.length || scenes.size !== p.scenes.length)
      ctx.addIssue({
        code: "custom",
        message: "Presentation identities must be unique",
      });
    let offset = 0;
    for (const chapter of manifest.chapters) {
      const chapterBlocks = p.content.filter((b) => b.chapterId === chapter.id);
      let end = 0;
      const texts = chapterBlocks.filter((b) => b.kind === "text");
      for (const b of texts) {
        if (b.start !== end)
          ctx.addIssue({
            code: "custom",
            message:
              "Presentation text ranges must cover original text exactly once",
          });
        end = b.end;
      }
      if (
        !texts.length ||
        end !== chapter.narrative.length ||
        chapterBlocks.filter((b) => b.kind === "media").length !==
          (chapter.type === "prose" ? 0 : 1) ||
        chapterBlocks.some(
          (b, i) => b.kind === "media" && i !== chapterBlocks.length - 1,
        )
      )
        ctx.addIssue({
          code: "custom",
          message:
            "Presentation must preserve every chapter's complete text and media",
        });
      const actual = p.content.slice(offset, offset + chapterBlocks.length);
      if (actual.some((b) => b.chapterId !== chapter.id))
        ctx.addIssue({
          code: "custom",
          message: "Presentation content must preserve chapter order",
        });
      offset += chapterBlocks.length;
    }
    if (new Set(p.sections.map((s) => s.id)).size !== p.sections.length)
      ctx.addIssue({
        code: "custom",
        message: "Presentation section IDs must be unique",
      });
    const sectionContent = new Set(
      p.sections.flatMap((s) => s.steps.flatMap((step) => step.contentIds)),
    );
    const coveredChapters = new Set(
      p.content.filter((b) => sectionContent.has(b.id)).map((b) => b.chapterId),
    );
    for (const sequence of manifest.visualSequences ?? [])
      if (sequence.steps.some((step) => coveredChapters.has(step.chapterId)))
        ctx.addIssue({
          code: "custom",
          message: `Shared presentation overlaps existing visual sequence "${sequence.id}". Explicit replacement is required.`,
        });
    const used = new Set<string>();
    let previous = -1;
    for (const section of p.sections) {
      let sectionPrevious = -1;
      if (new Set(section.steps.map((s) => s.id)).size !== section.steps.length)
        ctx.addIssue({
          code: "custom",
          message: "Presentation step IDs must be unique",
        });
      if (section.sceneId && !scenes.has(section.sceneId))
        ctx.addIssue({ code: "custom", message: "Missing presentation scene" });
      for (const step of section.steps)
        for (const id of step.contentIds) {
          const index = p.content.findIndex((c) => c.id === id);
          if (index < 0 || used.has(id) || index <= previous)
            ctx.addIssue({
              code: "custom",
              message: "Presentation content must exist once in reading order",
            });
          if (sectionPrevious >= 0 && index !== sectionPrevious + 1)
            ctx.addIssue({
              code: "custom",
              message: "Shared presentation must cover consecutive content",
            });
          sectionPrevious = index;
          previous = index;
          used.add(id);
        }
    }
    for (const block of p.content) {
      const chapter = chapters.get(block.chapterId);
      if (
        !chapter ||
        (block.kind === "text" &&
          (block.end < block.start || block.end > chapter.narrative.length)) ||
        (block.kind === "media" && chapter.type === "prose")
      )
        ctx.addIssue({
          code: "custom",
          message: "Invalid presentation content reference",
        });
    }
    for (const { scene } of p.scenes)
      for (const layer of scene.layers)
        if (
          layer.kind === "image" &&
          !manifest.assets.some(
            (a) => a.id === layer.assetId && a.kind === "image",
          )
        )
          ctx.addIssue({
            code: "custom",
            message: "Presentation image asset is missing",
          });
  });

function migratePublicationManifestV1(value: unknown): unknown {
  const parsed = publicationManifestV1Schema.safeParse(value);
  if (!parsed.success) return value;
  const legacy = parsed.data;
  const legacyDependencies = [
    ...(legacy.externalDependencies.some(
      ({ resourceId }) => resourceId === legacy.basemap.id,
    )
      ? []
      : [
          {
            resourceId: legacy.basemap.id,
            href: legacy.basemap.styleUrl,
            requirements: ["network", "cors"] as const,
          },
        ]),
    ...legacy.externalDependencies,
  ];
  return {
    ...legacy,
    schema: "earth-stories/publication/v2" as const,
    basemap: { delivery: "connected" as const, ...legacy.basemap },
    connectivity: {
      requested: legacy.publication.profile,
      state: "pending" as const,
    },
    dependencies: legacyDependencies.map((dependency) => ({
      id: `legacy:${dependency.resourceId}`,
      owner: {
        type:
          dependency.resourceId === legacy.basemap.id
            ? ("basemap" as const)
            : ("source" as const),
        id: dependency.resourceId,
      },
      locator: dependency.href,
      estimatedBytes: null,
      delivery: "connected" as const,
      materialization: "none" as const,
      requirements: dependency.requirements.includes("network")
        ? dependency.requirements
        : (["network", ...dependency.requirements] as Array<
            "network" | "cors" | "byte-ranges"
          >),
    })),
    projectionDefinitions: [],
    runtimeAssets: [],
  };
}

/** Canonical publication schema; preserve the legacy policy checks. */
export const publicationManifestSchema = z.preprocess((value) => {
  if (!value || typeof value !== "object") return value;
  let migrated: unknown = value;
  if (
    (migrated as { schema?: unknown }).schema === "earth-stories/publication/v1"
  )
    migrated = migratePublicationManifestV1(migrated);
  if (
    (migrated as { schema?: unknown }).schema === "earth-stories/publication/v2"
  ) {
    const parsed = publicationManifestV2Schema.safeParse(migrated);
    if (!parsed.success) return migrated;
    migrated = { ...parsed.data, schema: "earth-stories/publication/v3" };
  }
  return migrated;
}, publicationManifestV4Schema);

export function parsePublicationManifest(value: unknown): PublicationManifest {
  return publicationManifestSchema.parse(value);
}

export function publicationBasemapHref(basemap: PublicationBasemap): string {
  return basemap.delivery === "connected"
    ? basemap.styleUrl
    : basemap.styleHref;
}

export type PublicationAsset = z.infer<typeof publicationAssetSchema>;
export type PublicationProvenance = PublicationAsset["provenance"];
export type PublicationChapter = z.infer<typeof publicationChapterSchema>;
export type PublicationDependency = z.infer<typeof publicationDependencySchema>;
export type PublicationBasemap = z.infer<typeof publicationBasemapSchema>;
export type PublicationConnectivity = z.infer<
  typeof publicationConnectivitySchema
>;
export type PublicationManifestV1 = z.infer<typeof publicationManifestV1Schema>;
export type PublicationManifest = z.infer<typeof publicationManifestV4Schema>;
export type PublicationContinuation =
  PublicationManifest["continuations"][number];

/** Chapter-local appearance. Identity, delivery and provenance stay shared. */
export function resolveMapAsset(
  asset: PublicationAsset | null,
  overrides?: import("./project.js").LayerOverrides,
  includeHidden = false,
): PublicationAsset | null {
  if (!asset) return null;
  const override = overrides?.[asset.id];
  if (!override) return asset;
  if (override.visible === false && !includeHidden) return null;
  return override.presentation
    ? {
        ...asset,
        presentation: { ...asset.presentation, ...override.presentation },
      }
    : asset;
}
