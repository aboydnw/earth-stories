import { expect, it } from "vitest";
import { legacyArtworkProject } from "../../../../packages/story-schema/src/test-fixtures/artwork.js";
import { storyProjectV3Schema } from "@earth-stories/story-schema";
import { digestBytes } from "./candidate.js";
import { migrateGenerationJob } from "./job-migration.js";

function legacyJob() {
  const project = storyProjectV3Schema.parse(legacyArtworkProject());
  const data = { project, assets: [], warnings: [] };
  return {
    id: "old-job",
    stage: "ready",
    brief: {
      title: "Fjord",
      audience: "Public",
      takeaway: "Ice",
      narrative: "Ice",
      visualDirection: "Ink",
      references: [],
      requestedOutputs: ["illustration"],
    },
    plan: null,
    assets: [],
    candidate: { ...data, digest: digestBytes(JSON.stringify(data)) },
    error: null,
    createdAt: "2026-12-04T00:00:00.000Z",
    updatedAt: "2026-12-04T00:00:00.000Z",
    usage: [],
    acceptance: null,
  };
}
it("verifies the original bytes before migrating a saved candidate", () => {
  const raw = legacyJob();
  const { job, changed } = migrateGenerationJob(raw);
  expect(changed).toBe(true);
  expect(job.candidate?.project.schema).toBe("earth-stories/project/v4");
  expect(job.legacyReceipt?.candidateDigest).toBe(raw.candidate.digest);
  expect(job.candidate?.digest).not.toBe(raw.candidate.digest);
  expect(migrateGenerationJob(job)).toEqual({ job, changed: false });
  expect(raw.candidate.project.schema).toBe("earth-stories/project/v3");
});
it("rejects tampering before defaults or migration can hide it", () => {
  const raw = legacyJob();
  raw.candidate.project.metadata.title = "Changed";
  expect(() => migrateGenerationJob(raw)).toThrow(/integrity/i);
});
it("preserves accepted receipts exactly", () => {
  const raw = {
    ...legacyJob(),
    stage: "accepted",
    acceptance: {
      projectId: "story-artwork",
      candidateDigest: "original-receipt",
    },
  };
  expect(migrateGenerationJob(raw).job.acceptance).toEqual(raw.acceptance);
});
it("verifies and records the original source digest", () => {
  const raw = legacyJob();
  const source = raw.candidate.project;
  const sourceDigest = digestBytes(JSON.stringify(source));
  const enhanced = {
    ...raw,
    enhancement: { projectId: source.id, sourceDigest, warnings: [] },
  };
  const migrated = migrateGenerationJob(enhanced, source).job;
  expect(migrated.legacyReceipt?.sourceDigest).toBe(sourceDigest);
  expect(migrated.enhancement?.sourceDigest).not.toBe(sourceDigest);
  expect(() =>
    migrateGenerationJob(enhanced, { ...source, id: "changed" }),
  ).toThrow(/integrity/i);
});
it("keeps a legacy enhancement applicable against its migrated source", async () => {
  const { storyPlanSchema, parseStoryProject, defaultReaderPalette } =
    await import("@earth-stories/story-schema");
  const { assembleEnhancement } = await import("./enhancement.js");
  const raw = legacyJob();
  const source = raw.candidate.project;
  const original = source.chapters[0]!;
  if (original.type !== "illustrated") throw new Error("fixture");
  const addition = { ...original, id: "new-art" };
  const plan = storyPlanSchema.parse({
    title: "Fjord",
    description: "",
    palette: defaultReaderPalette,
    chapters: [{ ...addition, afterChapterId: "opening" }],
    artwork: [],
    warnings: [],
  });
  const data = {
    ...raw.candidate,
    project: { ...source, chapters: [...source.chapters, addition] },
  };
  const { digest: ignored, ...payload } = data;
  const enhanced = {
    ...raw,
    plan,
    candidate: { ...payload, digest: digestBytes(JSON.stringify(payload)) },
    enhancement: {
      projectId: source.id,
      sourceDigest: digestBytes(JSON.stringify(source)),
      warnings: [],
    },
  };
  const migrated = migrateGenerationJob(enhanced, source).job;
  expect(assembleEnhancement(migrated, parseStoryProject(source)).digest).toBe(
    migrated.candidate?.digest,
  );
});
it("recovers an import completed before the legacy job was marked accepted", async () => {
  const { mkdtemp, mkdir, writeFile, rm } = await import("node:fs/promises");
  const { tmpdir } = await import("node:os");
  const { join } = await import("node:path");
  const { ProjectStore } = await import("@earth-stories/project-store");
  const { parseStoryProject } = await import("@earth-stories/story-schema");
  const { GenerationJobs } = await import("./jobs.js");
  const root = await mkdtemp(join(tmpdir(), "earth-legacy-receipt-"));
  try {
    const raw = legacyJob();
    const project = storyProjectV3Schema.parse({
      ...raw.candidate.project,
      sources: [],
      visualSequences: [],
      chapters: [
        { id: "intro", type: "prose", title: "Title", narrative: "Words" },
      ],
    });
    const payload = { project, assets: [], warnings: [] };
    raw.candidate = {
      ...payload,
      digest: digestBytes(JSON.stringify(payload)),
    };
    const acceptance = {
      projectId: project.id,
      candidateDigest: raw.candidate.digest,
    };
    const store = new ProjectStore(root);
    await store.importCandidate({
      destinationId: project.id,
      jobId: raw.id,
      digest: raw.candidate.digest,
      project: parseStoryProject(project),
      assets: [],
      brief: raw.brief,
    });
    await mkdir(join(root, ".generation", raw.id), { recursive: true });
    await writeFile(
      join(root, ".generation", raw.id, "job.json"),
      JSON.stringify({ ...raw, acceptance }),
    );
    const jobs = new GenerationJobs(store, {
      configured: false,
      plan: async () => {
        throw new Error("Must not regenerate");
      },
    });
    await jobs.initialize();
    expect(await jobs.accept(raw.id)).toEqual(acceptance);
    expect(await jobs.accept(raw.id)).toEqual(acceptance);
    expect(await store.list()).toHaveLength(1);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
