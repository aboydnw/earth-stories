import { z } from "zod";
/** Scientific fields require a version that older readers cannot silently strip. */
export function usesScientificMaps(value: {
  sources?: ReadonlyArray<{ presentation?: object; provenance?: object }>;
  assets?: ReadonlyArray<{ presentation?: object; provenance?: object }>;
  chapters?: ReadonlyArray<object>;
  content?: ReadonlyArray<object>;
}): boolean {
  const presentationUses = (p?: object) =>
    !!p &&
    (("categoryLabels" in p && p.categoryLabels !== undefined) ||
      ("rasterMode" in p && p.rasterMode !== undefined));
  const chapterUses = (c: object) =>
    ("rasterTimeline" in c && c.rasterTimeline !== undefined) ||
    ("layerOverrides" in c &&
      Object.values(c.layerOverrides ?? {}).some(
        (o: unknown) =>
          !!o &&
          typeof o === "object" &&
          "presentation" in o &&
          !!o.presentation &&
          typeof o.presentation === "object" &&
          presentationUses(o.presentation),
      ));
  return (
    (value.sources ?? value.assets ?? []).some(
      (s) =>
        presentationUses(s.presentation) ||
        (!!s.provenance &&
          "scientificEvidence" in s.provenance &&
          s.provenance.scientificEvidence !== undefined),
    ) ||
    (value.chapters ?? []).some(chapterUses) ||
    (value.content ?? []).some(
      (c) =>
        "media" in c &&
        !!c.media &&
        typeof c.media === "object" &&
        chapterUses(c.media),
    )
  );
}

export const scientificEvidenceFields = [
  ["model", "Model"],
  ["modelVersion", "Model version"],
  ["imagery", "Input imagery"],
  ["observationPeriod", "Observation period"],
  ["outputMeaning", "Output meaning"],
  ["threshold", "Classification threshold"],
  ["crs", "Coordinate reference system"],
  ["resolution", "Spatial resolution"],
  ["trainingMethod", "Training methodology"],
  ["trainingCount", "Training sample count"],
  ["validationMethod", "Validation methodology"],
  ["validationCount", "Validation sample count"],
  ["limitations", "Limitations"],
] as const;

const evidenceText = z.string().min(1).max(4000).optional();
export const scientificEvidenceSchema = z
  .object({
    model: evidenceText,
    modelVersion: evidenceText,
    imagery: evidenceText,
    observationPeriod: evidenceText,
    outputMeaning: evidenceText,
    threshold: evidenceText,
    crs: evidenceText,
    resolution: evidenceText,
    trainingMethod: evidenceText,
    trainingCount: z.number().int().nonnegative().optional(),
    validationMethod: evidenceText,
    validationCount: z.number().int().nonnegative().optional(),
    limitations: evidenceText,
  })
  .strict();
export type ScientificEvidence = z.infer<typeof scientificEvidenceSchema>;
export function scientificEvidenceEntries(
  value?: ScientificEvidence,
): Array<[string, string]> {
  return scientificEvidenceFields.flatMap(([key, label]) =>
    value?.[key] !== undefined
      ? [[label, String(value[key])] as [string, string]]
      : [],
  );
}
