import { rasterTimelineSchema } from "./rasterTimeline.js";
import { scientificEvidenceSchema } from "./scientificMaps.js";
import { mapLayerIds } from "./manualStorytelling.js";
import { storyPresentationSchema } from "./composition.js";
import { validatePresentation } from "./compositionEditing.js";
import { contentBindingSchema } from "./contentBindings.js";
import {
  fromComposedProject,
  type ComposedProject,
} from "./compositionProject.js";
import {
  artworkSceneSchema,
  artworkSceneIdSchema,
  artworkSequenceSchema,
  artworkAccentSchema,
  renderArtworkScene,
} from "./artwork.js";
import { migrateArtworkV3 } from "./artworkMigration.js";
import { visualAccentsSchema, validateVisualAccents } from "./visualAccents.js";
import {
  visualSequencesSchema,
  validateVisualSequences,
} from "./visualSequences.js";
import { readerPaletteSchema, sceneSchema } from "./illustration.js";
import { z } from "zod";
import { COLORMAP_NAMES } from "./colormaps.js";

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

const isoDateOrDateTimeSchema = z.union([
  z.string().date(),
  z.string().datetime({ offset: true }),
]);

export const sourceProvenanceSchema = z.object({
  scientificEvidence: scientificEvidenceSchema.optional(),
  parentSourceId: z.string().min(1).optional(),
  publisher: z.string().nullable().default(null),
  sourceUrl: httpUrlSchema.nullable().default(null),
  licenseName: z.string().nullable().default(null),
  licenseUrl: httpUrlSchema.nullable().default(null),
  dataUpdatedAt: isoDateOrDateTimeSchema.nullable().default(null),
  accessedAt: isoDateOrDateTimeSchema.nullable().default(null),
  staleAfterDays: z
    .number()
    .int()
    .nonnegative()
    .max(36_500)
    .nullable()
    .default(null),
  temporalCoverage: z
    .object({
      start: isoDateOrDateTimeSchema.nullable().default(null),
      end: isoDateOrDateTimeSchema.nullable().default(null),
    })
    .nullable()
    .default(null),
  spatialCoverage: z.string().nullable().default(null),
  transformations: z.array(z.string()).default(() => []),
});

export type SourceProvenance = z.infer<typeof sourceProvenanceSchema>;

export function createDefaultSourceProvenance(): SourceProvenance {
  return {
    publisher: null,
    sourceUrl: null,
    licenseName: null,
    licenseUrl: null,
    dataUpdatedAt: null,
    accessedAt: null,
    staleAfterDays: null,
    temporalCoverage: null,
    spatialCoverage: null,
    transformations: [],
  };
}

export const defaultSourceProvenance = createDefaultSourceProvenance();

export const cameraSchema = z.object({
  center: z.tuple([z.number(), z.number()]),
  zoom: z.number(),
  bearing: z.number().default(0),
  pitch: z.number().default(0),
  terrain: z
    .object({ enabled: z.boolean(), exaggeration: z.number().min(0).max(10) })
    .optional(),
  globe: z.boolean().optional(),
  buildings: z.boolean().optional(),
});

export const LEGACY_DEFAULT_CAMERA: Camera = {
  center: [0, 20],
  zoom: 1.5,
  bearing: 0,
  pitch: 0,
};

export const flyoverKeyframeSchema = cameraSchema.extend({
  caption: z.string().default(""),
});

export const sourcePresentationSchema = z.object({
  opacity: z.number().min(0).max(1).default(0.85),
  color: z
    .string()
    .regex(/^#[0-9a-f]{6}$/i)
    .default("#cf3f02"),
  strokeColor: z
    .string()
    .regex(/^#[0-9a-f]{6}$/i)
    .default("#443f3f"),
  radius: z.number().min(1).max(40).default(6),
  sourceLayer: z.string().nullable().default(null),
  rasterBand: z.number().int().positive().default(1),
  rescale: z.tuple([z.number(), z.number()]).nullable().default(null),
  colormap: z.enum(COLORMAP_NAMES).default("viridis"),
  colormapReversed: z.boolean().default(false),
  legendTitle: z.string().default(""),
  legendVisible: z.boolean().default(true),
  symbolProperty: z.string().nullable().default(null),
  categoryColors: z
    .record(z.string(), z.string().regex(/^#[0-9a-f]{6}$/i))
    .default({}),
  categoryLabels: z.record(z.string(), z.string().max(200)).optional(),
  rasterMode: z.enum(["auto", "continuous", "categorical"]).optional(),
  filterProperty: z.string().nullable().default(null),
  filterValue: z.string().nullable().default(null),
});
export const chapterLayoutSchema = z
  .object({ width: z.enum(["inline", "wide", "full"]) })
  .strict();
// Overrides must omit unspecified fields: partial() alone retains Zod defaults
// and would accidentally replace inherited source settings when editing one color.
export const presentationOverridesSchema = z
  .object({
    opacity: sourcePresentationSchema.shape.opacity.removeDefault().optional(),
    color: sourcePresentationSchema.shape.color.removeDefault().optional(),
    strokeColor: sourcePresentationSchema.shape.strokeColor
      .removeDefault()
      .optional(),
    radius: sourcePresentationSchema.shape.radius.removeDefault().optional(),
    sourceLayer: sourcePresentationSchema.shape.sourceLayer
      .removeDefault()
      .optional(),
    rasterBand: sourcePresentationSchema.shape.rasterBand
      .removeDefault()
      .optional(),
    rescale: sourcePresentationSchema.shape.rescale.removeDefault().optional(),
    colormap: sourcePresentationSchema.shape.colormap
      .removeDefault()
      .optional(),
    colormapReversed: sourcePresentationSchema.shape.colormapReversed
      .removeDefault()
      .optional(),
    legendTitle: sourcePresentationSchema.shape.legendTitle
      .removeDefault()
      .optional(),
    legendVisible: sourcePresentationSchema.shape.legendVisible
      .removeDefault()
      .optional(),
    symbolProperty: sourcePresentationSchema.shape.symbolProperty
      .removeDefault()
      .optional(),
    categoryColors: sourcePresentationSchema.shape.categoryColors
      .removeDefault()
      .optional(),
    categoryLabels: sourcePresentationSchema.shape.categoryLabels,
    rasterMode: sourcePresentationSchema.shape.rasterMode,
    filterProperty: sourcePresentationSchema.shape.filterProperty
      .removeDefault()
      .optional(),
    filterValue: sourcePresentationSchema.shape.filterValue
      .removeDefault()
      .optional(),
  })
  .strict();
export const layerOverridesSchema = z.record(
  z.string().min(1),
  z
    .object({
      visible: z.boolean().optional(),
      presentation: presentationOverridesSchema.optional(),
    })
    .strict(),
);
export type SourcePresentation = z.infer<typeof sourcePresentationSchema>;
export type LayerOverrides = z.infer<typeof layerOverridesSchema>;

const sourceBaseSchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1),
  attribution: z.string().nullable().default(null),
  sizeBytes: z.number().int().nonnegative().nullable().default(null),
  delivery: z.enum(["auto", "included", "connected"]).default("auto"),
  referenceUsage: z.enum(["reference", "display"]).optional(),
  allowDerivatives: z.boolean().optional(),
  provenance: sourceProvenanceSchema.default(createDefaultSourceProvenance),
  presentation: sourcePresentationSchema.optional(),
});

export const projectSourceSchema = z.discriminatedUnion("kind", [
  sourceBaseSchema.extend({
    kind: z.literal("local-geojson"),
    path: z.string().min(1),
  }),
  sourceBaseSchema.extend({
    kind: z.literal("pmtiles"),
    locator: z.string().min(1),
    tileType: z.enum(["raster", "vector"]),
  }),
  sourceBaseSchema.extend({
    kind: z.literal("geoparquet"),
    locator: z.string().min(1),
  }),
  sourceBaseSchema.extend({
    kind: z.literal("image"),
    path: z.string().min(1),
  }),
  sourceBaseSchema.extend({
    kind: z.literal("csv"),
    path: z.string().min(1),
  }),
  sourceBaseSchema.extend({
    kind: z.literal("cog"),
    locator: z.string().min(1),
    cog: z
      .object({
        epsg: z.number().int().positive(),
        definition: z.string().min(1),
      })
      .nullable()
      .optional(),
  }),
  sourceBaseSchema.extend({
    kind: z.literal("xyz"),
    locator: z.string().min(1),
  }),
  sourceBaseSchema.extend({
    kind: z.literal("zarr"),
    locator: httpUrlSchema,
    variable: z.string().min(1),
    selection: z.record(z.string(), z.number().int().nonnegative()).default({}),
    timeDimension: z.string().nullable().default(null),
    timesteps: z
      .array(
        z.object({ label: z.string(), index: z.number().int().nonnegative() }),
      )
      .default([]),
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
        crs: z.string().default("EPSG:4326"),
      })
      .nullable()
      .default(null),
  }),
  sourceBaseSchema.extend({
    kind: z.literal("trajectory"),
    locator: z.string().min(1),
    trailLength: z.number().positive().default(600),
  }),
  sourceBaseSchema.extend({
    kind: z.literal("copc"),
    locator: z.string().min(1),
    colorMode: z
      .enum(["elevation", "intensity", "classification", "rgb"])
      .default("elevation"),
    pointSize: z.number().min(1).max(10).default(2),
  }),
]);

export const projectDataAssetSchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1),
  path: z.string().min(1),
  format: z.enum([
    "geotiff",
    "shapefile-zip",
    "geojson",
    "csv",
    "netcdf",
    "hdf5",
    "las",
    "laz",
    "gpx",
  ]),
  sizeBytes: z.number().int().nonnegative(),
  createdAt: z.string().datetime(),
  preparedSourceId: z.string().min(1).nullable().default(null),
});

export const chartSeriesSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("table") }),
  z.object({
    kind: z.literal("histogram"),
    bins: z.number().int().min(2).max(256).default(20),
  }),
  z.object({
    kind: z.literal("timeseries"),
    point: z.tuple([z.number(), z.number()]),
  }),
]);

export type ChartSeries = z.infer<typeof chartSeriesSchema>;

const chapterBaseSchema = z.object({
  id: z.string().min(1),
  title: z.string(),
  narrative: z.string(),
  layout: chapterLayoutSchema.optional(),
  layerOverrides: layerOverridesSchema.optional(),
});

export const legacyProjectChapterSchema = z.discriminatedUnion("type", [
  chapterBaseSchema.extend({ type: z.literal("prose") }),
  chapterBaseSchema.extend({
    type: z.literal("map"),
    caption: z.string().optional(),
    camera: cameraSchema,
    sourceId: z.string().min(1),
    overlaySourceIds: z.array(z.string().min(1)).optional(),
    transition: z.enum(["fly-to", "instant"]).optional(),
    temporalPosition: z.number().min(0).max(1).optional(),
    rasterTimeline: rasterTimelineSchema.optional(),
  }),
  chapterBaseSchema.extend({
    type: z.literal("scrolly"),
    tourId: z.string().min(1).optional(),
    caption: z.string().optional(),
    camera: cameraSchema,
    sourceId: z.string().min(1),
    overlaySourceIds: z.array(z.string().min(1)).optional(),
    transition: z.enum(["fly-to", "instant"]).optional(),
    overlayPosition: z.enum(["left", "right", "below"]).optional(),
    temporalPosition: z.number().min(0).max(1).optional(),
    rasterTimeline: rasterTimelineSchema.optional(),
  }),
  chapterBaseSchema.extend({
    type: z.literal("image"),
    sourceId: z.string().min(1),
    alt: z.string(),
    caption: z.string().default(""),
  }),
  chapterBaseSchema.extend({
    type: z.literal("chart"),
    sourceId: z.string().min(1),
    series: chartSeriesSchema.default({ kind: "table" }),
    chartType: z.enum(["bar", "line"]),
    xColumn: z.string().default(""),
    yColumn: z.string().default(""),
    yColumns: z.array(z.string().min(1)).optional(),
    seriesColumn: z.string().nullable().optional(),
    xLabel: z.string().optional(),
    yLabel: z.string().optional(),
    yScale: z.enum(["linear", "log"]).optional(),
    xMin: z.union([z.number(), z.string()]).nullable().optional(),
    xMax: z.union([z.number(), z.string()]).nullable().optional(),
  }),
  chapterBaseSchema.extend({
    type: z.literal("video"),
    provider: z.enum(["youtube", "vimeo"]),
    videoId: z.string().min(1),
    originalUrl: httpUrlSchema,
  }),
  chapterBaseSchema.extend({
    type: z.literal("flyover"),
    caption: z.string().optional(),
    sourceId: z.string().min(1).nullable().default(null),
    overlaySourceIds: z.array(z.string().min(1)).default([]),
    keyframes: z.array(flyoverKeyframeSchema).min(2),
    scrollLength: z.number().min(0.5).max(5).default(1),
  }),
]);

export const projectChapterSchema = z.discriminatedUnion("type", [
  ...legacyProjectChapterSchema.options,
  chapterBaseSchema
    .extend({
      type: z.literal("illustrated"),
      alt: z.string(),
      caption: z.string().default(""),
      scene: sceneSchema,
    })
    .strict(),
]);

const storyProjectFields = {
  id: z.string().min(1),
  metadata: z.object({
    title: z.string().min(1),
    description: z.string(),
    author: z.string().nullable().default(null),
    created: z.string().datetime(),
    updated: z.string().datetime(),
  }),
  basemap: z.object({
    id: z.string().min(1),
    label: z.string().min(1),
    styleUrl: z.string().url(),
    attribution: z.string().nullable().default(null),
  }),
  sources: z.array(projectSourceSchema),
  dataAssets: z.array(projectDataAssetSchema).default([]),
  chapters: z.array(legacyProjectChapterSchema).min(1),
};

export const storyProjectV1Schema = z
  .object({
    schema: z.literal("earth-stories/project/v1"),
    ...storyProjectFields,
    publication: z
      .object({
        profile: z
          .enum(["connected", "portable", "custom"])
          .default("connected"),
        theme: z.enum(["cng", "editorial", "atlas"]).default("cng"),
        atmosphere: z.enum(["none", "sea", "ice"]).optional(),
      })
      .default({ profile: "connected", theme: "cng" }),
  })
  .strict();

export const storyProjectV2Schema = z
  .object({
    schema: z.literal("earth-stories/project/v2"),
    ...storyProjectFields,
    publication: z
      .object({
        profile: z
          .enum(["connected", "portable", "custom", "offline"])
          .default("connected"),
        theme: z.enum(["cng", "editorial", "atlas"]).default("cng"),
        atmosphere: z.enum(["none", "sea", "ice"]).optional(),
        offlineBasemap: z
          .object({ mode: z.literal("neutral") })
          .default({ mode: "neutral" }),
        /** Offer readers an "Open in GeoLibre" link. Absent means enabled. */
        geolibreContinuation: z.boolean().optional(),
      })
      .default({
        profile: "connected",
        theme: "cng",
        offlineBasemap: { mode: "neutral" },
      }),
  })
  .strict();

export const storyProjectV3Schema = storyProjectV2Schema
  .extend({
    schema: z.literal("earth-stories/project/v3"),
    chapters: z.array(projectChapterSchema).min(1),
    visualSequences: visualSequencesSchema.optional(),
    visualAccents: visualAccentsSchema.optional(),
    publication: storyProjectV2Schema.shape.publication
      .removeDefault()
      .extend({ palette: readerPaletteSchema.optional() })
      .default({
        profile: "connected",
        theme: "cng",
        offlineBasemap: { mode: "neutral" },
      }),
  })
  .superRefine((project, ctx) => {
    for (const message of validateVisualAccents(
      project.chapters,
      project.visualAccents,
      project.visualSequences,
    ))
      ctx.addIssue({ code: "custom", path: ["visualAccents"], message });
    for (const message of validateVisualSequences(
      project.chapters,
      project.visualSequences,
    ))
      ctx.addIssue({ code: "custom", path: ["visualSequences"], message });
  });

export const artworkIllustratedChapterSchema = chapterBaseSchema
  .extend({
    type: z.literal("illustrated"),
    alt: z.string(),
    caption: z.string().default(""),
    sceneId: artworkSceneIdSchema,
  })
  .strict();
export const artworkChapterSchema = z.discriminatedUnion("type", [
  ...legacyProjectChapterSchema.options,
  artworkIllustratedChapterSchema,
]);
export const storyProjectV4Schema = z
  .object({
    ...storyProjectV3Schema.shape,
    schema: z.literal("earth-stories/project/v4"),
    publication: storyProjectV3Schema.shape.publication
      .removeDefault()
      .extend({
        theme: z.enum(["cng", "editorial", "atlas", "article"]).default("cng"),
      })
      .default({
        profile: "connected",
        theme: "cng",
        offlineBasemap: { mode: "neutral" },
      }),

    chapters: z.array(artworkChapterSchema).min(1),
    artworkScenes: z.array(artworkSceneSchema).default([]),
    contentBindings: z.array(contentBindingSchema).optional(),
    presentation: storyPresentationSchema.optional(),
    visualSequences: z.array(artworkSequenceSchema).max(12).optional(),
    visualAccents: z.array(artworkAccentSchema).max(12).optional(),
  })
  .strict()
  .superRefine((project, ctx) => {
    project.chapters.forEach((chapter, index) => {
      const ids = new Set(mapLayerIds(chapter));
      for (const id of Object.keys(chapter.layerOverrides ?? {})) {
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
      }
    });
    for (const message of validatePresentation(project))
      ctx.addIssue({ code: "custom", path: ["presentation"], message });
    const scenes = new Map(project.artworkScenes.map((s) => [s.id, s]));
    if (scenes.size !== project.artworkScenes.length)
      ctx.addIssue({
        code: "custom",
        path: ["artworkScenes"],
        message: "Scene IDs must be unique",
      });
    let missing = false;
    const resolve = (id: string) => {
      const scene = scenes.get(id);
      if (!scene) {
        missing = true;
        ctx.addIssue({
          code: "custom",
          message: `Unknown artwork scene: ${id}`,
        });
        return undefined;
      }
      return renderArtworkScene(scene);
    };
    const { artworkScenes, contentBindings, presentation, ...rest } = project;
    const legacy = {
      ...rest,
      schema: "earth-stories/project/v3",
      publication: { ...project.publication, theme: "cng" },
      chapters: project.chapters.map((c) => {
        if (c.type !== "illustrated") return c;
        const { sceneId, ...p } = c;
        return { ...p, scene: resolve(sceneId) };
      }),
      ...(project.visualSequences
        ? {
            visualSequences: project.visualSequences.map(
              ({ sceneId, ...p }) => ({ ...p, scene: resolve(sceneId) }),
            ),
          }
        : {}),
      ...(project.visualAccents
        ? {
            visualAccents: project.visualAccents.map(({ sceneId, ...p }) => ({
              ...p,
              scene: resolve(sceneId),
            })),
          }
        : {}),
    };
    if (!missing) {
      const result = storyProjectV3Schema.safeParse(legacy);
      if (!result.success)
        for (const issue of result.error.issues) ctx.addIssue({ ...issue });
    }
  });

function migrateStoryProjectV1(value: unknown): unknown {
  const parsed = storyProjectV1Schema.safeParse(value);
  if (!parsed.success) return value;
  const legacy = parsed.data;
  return {
    ...legacy,
    schema: "earth-stories/project/v2" as const,
    publication: {
      ...legacy.publication,
      offlineBasemap: { mode: "neutral" as const },
    },
  };
}

/** Validated chapter-authoring projection. Disk persistence uses normalized v5. */
export const storyProjectSchema = z.preprocess((value, ctx) => {
  if (!value || typeof value !== "object") return value;
  let migrated: unknown = value;
  if (
    [
      "earth-stories/project/v5",
      "earth-stories/project/v6",
      "earth-stories/project/v7",
    ].includes(String((value as { schema?: unknown }).schema))
  )
    return fromComposedProject(value as ComposedProject);
  if ((migrated as { schema?: unknown }).schema === "earth-stories/project/v1")
    migrated = migrateStoryProjectV1(migrated);
  if (
    (migrated as { schema?: unknown }).schema === "earth-stories/project/v2"
  ) {
    const parsed = storyProjectV2Schema.safeParse(migrated);
    if (!parsed.success) return migrated;
    migrated = { ...parsed.data, schema: "earth-stories/project/v3" };
  }
  if (
    (migrated as { schema?: unknown }).schema === "earth-stories/project/v3"
  ) {
    const parsed = storyProjectV3Schema.safeParse(migrated);
    if (!parsed.success) {
      for (const issue of parsed.error.issues) ctx.addIssue({ ...issue });
      return z.NEVER;
    }
    migrated = migrateArtworkV3(parsed.data);
  }
  return migrated;
}, storyProjectV4Schema);

export class UnsupportedProjectSchemaError extends Error {
  constructor(schema: unknown) {
    super(
      `Unsupported Earth Stories project schema: ${typeof schema === "string" ? schema : "missing schema identifier"}`,
    );
    this.name = "UnsupportedProjectSchemaError";
  }
}

/**
 * Single entry point for reading persisted projects. Future schema versions
 * migrate here before validation so storage callers never silently lose a
 * project merely because its on-disk contract is older.
 */
export function parseStoryProject(value: unknown): StoryProject {
  if (!value || typeof value !== "object") {
    throw new UnsupportedProjectSchemaError(undefined);
  }
  const schema = (value as { schema?: unknown }).schema;
  switch (schema) {
    case "earth-stories/project/v1":
      return storyProjectSchema.parse(value);
    case "earth-stories/project/v2":
      return storyProjectSchema.parse(value);
    case "earth-stories/project/v3":
      return storyProjectSchema.parse(value);
    case "earth-stories/project/v4":
      return storyProjectV4Schema.parse(value);
    case "earth-stories/project/v7":
    case "earth-stories/project/v6":
    case "earth-stories/project/v5":
      return fromComposedProject(value as ComposedProject);
    default:
      throw new UnsupportedProjectSchemaError(schema);
  }
}

export type Camera = z.infer<typeof cameraSchema>;
export type FlyoverKeyframe = z.infer<typeof flyoverKeyframeSchema>;
export type ProjectSource = z.infer<typeof projectSourceSchema>;
export type ProjectDataAsset = z.infer<typeof projectDataAssetSchema>;
export type ProjectChapterV3 = z.infer<typeof projectChapterSchema>;
export type ProjectChapter = z.infer<typeof artworkChapterSchema>;

/**
 * Whether a source carries what a timeseries chart needs: a time dimension,
 * the timesteps to read, and the spatial transform that turns a coordinate
 * into a pixel. A Zarr connection can be added before discovery fills these
 * in, and a chart built on one would fail at read time.
 */
export function supportsTimeseriesChart(source: ProjectSource): boolean {
  if (
    source.kind !== "zarr" ||
    source.timeDimension === null ||
    source.timesteps.length === 0 ||
    source.geozarr === null
  )
    return false;
  // A degenerate transform has no inverse, so no coordinate maps to a pixel.
  const [a, b, , d, e] = source.geozarr.transform;
  return a * e - b * d !== 0;
}

/** Sources a chart chapter can read: a CSV table, a raster, or a timed Zarr. */
export function supportsChart(source: ProjectSource): boolean {
  return (
    source.kind === "csv" ||
    source.kind === "cog" ||
    supportsTimeseriesChart(source)
  );
}
export type StoryProjectV1 = z.infer<typeof storyProjectV1Schema>;
export type StoryProjectV3 = z.infer<typeof storyProjectV3Schema>;
export type StoryProject = z.infer<typeof storyProjectV4Schema>;
