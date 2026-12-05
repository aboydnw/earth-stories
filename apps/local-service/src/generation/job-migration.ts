import { isDeepStrictEqual } from "node:util";
import { resolveProjectArtwork } from "@earth-stories/publisher";
import { assembleEnhancement } from "./enhancement.js";
import {
  generationJobSchema,
  parseStoryProject,
  type GenerationJob,
} from "@earth-stories/story-schema";
import { digestBytes } from "./candidate.js";

export type MigratedJob = { job: GenerationJob; changed: boolean };
/** Verify the uncoerced payload first: schema defaults must never repair tampering. */
export function migrateGenerationJob(
  raw: unknown,
  rawSource?: unknown,
): MigratedJob {
  if (!raw || typeof raw !== "object")
    throw new Error("Invalid generation checkpoint");
  const value = structuredClone(raw) as Record<string, unknown>;
  const candidate = value.candidate as Record<string, unknown> | null;
  const enhancement = value.enhancement as
    { projectId: string; sourceDigest: string } | undefined;
  const receipt = value.legacyReceipt as GenerationJob["legacyReceipt"];
  const legacyCandidate =
    candidate &&
    (candidate.project as { schema?: string })?.schema !==
      "earth-stories/project/v4";
  const legacySource =
    rawSource &&
    (rawSource as { schema?: string }).schema !== "earth-stories/project/v4";
  if (!legacyCandidate && (!legacySource || receipt))
    return { job: generationJobSchema.parse(value), changed: false };
  const legacyReceipt: NonNullable<GenerationJob["legacyReceipt"]> = {
    version: 1,
  };
  if (candidate) {
    const { digest, ...data } = candidate;
    if (digestBytes(JSON.stringify(data)) !== digest)
      throw new Error("Candidate integrity check failed before migration.");
    legacyReceipt.candidateDigest = String(digest);
    const project = parseStoryProject(candidate.project);
    const canonical = { ...data, project };
    value.candidate = {
      ...canonical,
      digest: digestBytes(JSON.stringify(canonical)),
    };
  }
  if (enhancement) {
    if (
      !rawSource ||
      digestBytes(JSON.stringify(rawSource)) !== enhancement.sourceDigest
    )
      throw new Error("Source integrity check failed before migration.");
    const source = parseStoryProject(rawSource);
    if (source.id !== enhancement.projectId)
      throw new Error("Source integrity check failed before migration.");
    legacyReceipt.sourceDigest = enhancement.sourceDigest;
    value.enhancement = {
      ...enhancement,
      sourceDigest: digestBytes(JSON.stringify(source)),
    };
  }
  value.legacyReceipt = legacyReceipt;
  const job = generationJobSchema.parse(value);
  if (
    job.enhancement &&
    job.plan &&
    !job.plan.artwork.length &&
    job.candidate &&
    rawSource
  ) {
    const rebuilt = assembleEnhancement(job, parseStoryProject(rawSource));
    const reviewed = {
      ...job.candidate,
      project: resolveProjectArtwork(job.candidate.project),
      digest: undefined,
    };
    const expected = {
      ...rebuilt,
      project: resolveProjectArtwork(rebuilt.project),
      digest: undefined,
    };
    if (!isDeepStrictEqual(reviewed, expected))
      throw new Error(
        "Legacy enhancement integrity does not match its saved plan.",
      );
    job.candidate = rebuilt;
  }
  return { job, changed: true };
}
