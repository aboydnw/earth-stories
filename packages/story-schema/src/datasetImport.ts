import { z } from "zod";

export const RAW_DATA_EXTENSIONS = [
  "csv",
  "tsv",
  "gpkg",
  "kml",
  "kmz",
  "fgb",
  "gpx",
  "nc",
  "nc4",
  "netcdf",
  "h5",
  "hdf5",
  "las",
  "laz",
] as const;
export const GEOJSON_PREPARATION_BYTES = 8 * 1024 * 1024;
export function rawDatasetFormat(
  filename: string,
  sizeBytes = 0,
): string | null {
  const extension = filename.toLowerCase().split(".").pop() ?? "";
  if (
    ["geojson", "json"].includes(extension) &&
    sizeBytes >= GEOJSON_PREPARATION_BYTES
  )
    return extension;
  return (RAW_DATA_EXTENSIONS as readonly string[]).includes(extension)
    ? extension
    : null;
}
const field = z.string().min(1).max(512);
const geometry = z.discriminatedUnion("mode", [
  z
    .object({
      mode: z.literal("xy"),
      xColumn: field,
      yColumn: field,
      crs: field,
    })
    .strict()
    .refine(
      (v) => v.xColumn !== v.yColumn,
      "Choose different coordinate columns",
    ),
  z.object({ mode: z.literal("wkt"), column: field, crs: field }).strict(),
]);
export const datasetImportOptionsSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("table"), geometry }).strict(),
  z.object({ kind: z.literal("table-only") }).strict(),
  z
    .object({
      kind: z.literal("vector"),
      layer: field,
      crsOverride: field.optional(),
    })
    .strict(),
  z.object({ kind: z.literal("raster-table"), table: field }).strict(),
  z
    .object({ kind: z.literal("gpx"), mode: z.enum(["static", "timed"]) })
    .strict(),
  z
    .object({
      kind: z.literal("array"),
      group: z.string().max(1024),
      variable: field,
      indices: z.record(z.string(), z.number().int().nonnegative()),
    })
    .strict(),
  z
    .object({ kind: z.literal("pointcloud"), crsOverride: field.optional() })
    .strict(),
]);
export const datasetInspectionSchema = z.object({
  format: z.string(),
  columns: z.array(z.string()).default([]),
  preview: z.array(z.record(z.string(), z.string().nullable())).default([]),
  layers: z
    .array(
      z.object({
        name: z.string(),
        kind: z.enum(["vector", "raster"]),
        crs: z.string().nullable(),
        description: z.string().default(""),
      }),
    )
    .default([]),
  variables: z
    .array(
      z.object({
        name: z.string(),
        group: z.string(),
        dimensions: z.array(z.string()),
        shape: z.array(z.number().int().nonnegative()),
        compatible: z.boolean(),
        reason: z.string().default(""),
        units: z.string().optional(),
        decodedBytes: z.number().nonnegative().optional(),
        coordinates: z
          .record(
            z.string(),
            z.object({
              labels: z.array(z.string()),
              units: z.string(),
              calendar: z.string(),
            }),
          )
          .optional(),
      }),
    )
    .default([]),
  warnings: z.array(z.string()).default([]),
  timed: z.boolean().default(false),
  copc: z.boolean().default(false),
});
export const datasetImportSchema = z.object({
  version: z.literal(1),
  kind: z.literal("dataset-import"),
  id: z.uuid(),
  label: z.string(),
  format: z.string(),
  sizeBytes: z.number().nonnegative(),
  originalFile: z.string().regex(/^original\.[a-z0-9]+$/),
  inspection: datasetInspectionSchema.nullable().default(null),
  options: datasetImportOptionsSchema.nullable().default(null),
});
export type DatasetImport = z.infer<typeof datasetImportSchema>;
export type DatasetInspection = z.infer<typeof datasetInspectionSchema>;
export type DatasetImportOptions = z.infer<typeof datasetImportOptionsSchema>;
