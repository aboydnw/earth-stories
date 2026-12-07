import {
  readFile,
  writeFile,
  mkdir,
  mkdtemp,
  rm,
  copyFile,
  readdir,
} from "node:fs/promises";
import { randomInt } from "node:crypto";
import { join, resolve, dirname } from "node:path";
import { tmpdir } from "node:os";
import { ProjectStore } from "@earth-stories/project-store";
import {
  parseStoryProject,
  storyBriefSchema,
  createArtworkScene,
  sceneSchema,
  type StoryBrief,
  type GenerationJob,
} from "@earth-stories/story-schema";
import { GenerationJobs } from "../apps/local-service/src/generation/jobs.js";
import {
  BrowserArtworkReviewRenderer,
  reviewArtifactStore,
} from "../apps/local-service/src/generation/artwork-review-renderer.js";
import { inspectArtworkContext } from "../apps/local-service/src/generation/artwork-tools.js";
import { mockArtworkWorkflow } from "../apps/local-service/src/generation/workflow-fixture.js";
import { digestBytes } from "../apps/local-service/src/generation/candidate.js";
const arg = (name: string) => {
  const i = process.argv.indexOf(name);
  return i < 0 ? undefined : process.argv[i + 1];
};
const live = process.argv.includes("--live"),
  output = resolve(arg("--output") ?? "/tmp/earth-artwork-evaluation"),
  origin = arg("--service") ?? "http://127.0.0.1:4317";
const base = resolve("fixtures/illustration-workflow"),
  cases = JSON.parse(
    await readFile(join(base, "evaluation-cases.json"), "utf8"),
  );
await mkdir(output, { recursive: true });
const api = async (
  path: string,
  body?: unknown,
  method = body ? "POST" : "GET",
) => {
  const r = await fetch(origin + path, {
    method,
    headers: { origin, "content-type": "application/json" },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  const value = await r.json();
  if (!r.ok) throw Error(value.error ?? `Service ${r.status}`);
  return value;
};
let selectedModel = arg("--model");
if (live) {
  if (!["127.0.0.1", "localhost"].includes(new URL(origin).hostname))
    throw Error("Live evaluation requires the normal loopback service.");
  selectedModel ??= (await api("/api/generation/models"))[0]?.id;
  if (!selectedModel)
    throw Error("No model is available through the selected connection.");
  const status = await api("/api/generation/status");
  if (!status.configured || !status.visualReview?.available)
    throw Error(
      "Live evaluation needs an existing connected account and available capture in the normal service. This command never reads credential files.",
    );
}
const baselineContract = JSON.parse(
  await readFile(join(base, "baseline-contract.json"), "utf8"),
);
const report: any = {
  baselineContract,
  workflowContract: "earth-artwork-roles-v1",
  model:
    arg("--model") ??
    (live
      ? "normal service selected account default"
      : "deterministic-fixture-v1"),
  mode: live ? "live" : "explicit mock",
  humanReview: "not run",
  artisticImprovement: "not established",
  cases: [],
  rubric: [
    "subject/style coherence",
    "text readability",
    "useful visible motion",
    "editability",
    "unintended content changes",
    "number of corrections needed",
  ],
};
for (const item of cases) {
  const dir = join(output, item.id);
  await mkdir(dir, { recursive: true });
  let source = parseStoryProject(
    JSON.parse(await readFile(resolve(base, item.project), "utf8")),
  );
  if (item.id !== "nested-old-art") {
    source.visualSequences = [];
    source.visualAccents = [];
    source.artworkScenes = [];
    source.chapters = source.chapters.map((c) =>
      c.type === "illustrated"
        ? {
            id: c.id,
            type: "prose" as const,
            title: c.title,
            narrative: c.narrative,
          }
        : c,
    );
  }
  const referenceInputs = await Promise.all(
    item.inputPaths.map(async (p: string, i: number) => ({
      kind: "upload",
      name: p,
      classification: "background",
      mediaType: "image/png",
      data: (await readFile(join(base, p))).toString("base64"),
      artworkRole:
        item.id === "prepared-layers" && i > 0 ? "layer" : "original",
    })),
  );
  const scope = {
    mode: item.id === "nested-old-art" ? "replace" : "add",
    chapterIds: source.chapters.map((c) => c.id),
    replacementTargets:
      item.id === "nested-old-art"
        ? [{ kind: "chapter", id: source.chapters[0]!.id }]
        : [],
  };
  const brief = storyBriefSchema.parse({
    title: item.title,
    audience: "Public",
    takeaway: "",
    narrative: "",
    visualDirection: item.brief,
    references: referenceInputs,
    requestedOutputs: ["illustration", "animation"],
    visualTreatment: "whole-story",
    artworkScope: scope,
    ...(selectedModel ? { model: selectedModel } : {}),
  });
  await writeFile(
    join(dir, "input.json"),
    JSON.stringify(
      {
        case: item,
        brief: {
          ...brief,
          references: brief.references.map(({ data, ...r }: any) => r),
        },
        source,
      },
      null,
      2,
    ),
  );
  const results: any[] = [];
  for (const mode of ["legacy-single-call", "workflow"] as const) {
    const runDir = join(dir, mode);
    await mkdir(runDir, { recursive: true });
    const started = Date.now();
    let jobs: GenerationJobs | undefined,
      temp: string | undefined,
      job: GenerationJob | undefined;
    try {
      if (live) {
        // Create only named synthetic fixtures through normal project APIs.
        const created = await api("/api/projects", {
          title: `Evaluation fixture: ${item.title}`,
        });
        source = {
          ...source,
          id: created.id,
          metadata: {
            ...source.metadata,
            created: created.metadata.created,
            updated: created.metadata.updated,
          },
        };
        for (const s of source.sources) {
          if ("path" in s && s.path) {
            const contents = await readFile(
              resolve(dirname(resolve(base, item.project)), s.path),
            );
            const response = await fetch(
              `${origin}/api/projects/${created.id}/assets?filename=${encodeURIComponent(s.path.split("/").at(-1)!)}`,
              {
                method: "POST",
                headers: { origin, "content-type": "application/octet-stream" },
                body: contents,
              },
            );
            if (!response.ok) throw Error("Fixture asset upload failed.");
            s.path = (await response.json()).path;
          }
        }
        source = await api(`/api/projects/${created.id}`, source, "PUT");
        job = await api(
          mode === "workflow"
            ? "/api/generation/enhance"
            : "/api/generation/evaluation/jobs",
          {
            brief,
            projectId: source.id,
            sourceUpdated: source.metadata.updated,
            ...(mode === "legacy-single-call" ? { mode } : {}),
          },
        );
        while (!["ready", "failed", "cancelled"].includes(job!.stage)) {
          await new Promise((r) => setTimeout(r, 1000));
          job = await api(`/api/generation/jobs/${job!.id}`);
        }
      } else {
        temp = await mkdtemp(join(tmpdir(), "earth-evaluation-"));
        const store = new ProjectStore(join(temp, "projects"));
        await store.initialize();
        await mkdir(store.projectPath(source.id), { recursive: true });
        await writeFile(
          join(store.projectPath(source.id), "story.json"),
          JSON.stringify(source),
        );
        for (const s of source.sources)
          if ("path" in s && s.path) {
            const dest = join(store.projectPath(source.id), s.path);
            await mkdir(dirname(dest), { recursive: true });
            await copyFile(
              resolve(dirname(resolve(base, item.project)), s.path),
              dest,
            );
          }
        const mock = mockArtworkWorkflow();
        mock.provider.plan = async (_brief, refs) => ({
          plan: {
            title: source.metadata.title,
            description: source.metadata.description ?? "",
            palette: {
              background: "#edf2f7",
              surface: "#ffffff",
              text: "#263b50",
              mutedText: "#536275",
              accent: "#386c93",
              accentText: "#2a5a80",
            },
            chapters: [
              {
                id: "baseline-art",
                afterChapterId: source.chapters.at(-1)!.id,
                type: "illustrated",
                title: "Glacier",
                narrative: "",
                alt: "Glacier",
                caption: "Synthetic baseline",
                scene: sceneSchema.parse({
                  width: 1000,
                  height: 600,
                  layers: [
                    {
                      id: "ice",
                      kind: "path",
                      pathData: "M 0 0 L 1 0 L 1 1 Z",
                      keyframes: [
                        { at: 0, x: 0, y: 0, scale: 1, opacity: 1, reveal: 1 },
                        {
                          at: 1,
                          x: 0.2,
                          y: 0,
                          scale: 1,
                          opacity: 1,
                          reveal: 1,
                        },
                      ],
                    },
                    ...refs
                      .filter((r) => r.artwork)
                      .map((r, i) => ({
                        id: `supplied-${i}`,
                        kind: "image",
                        sourceId: r.artwork!.sourceId,
                        alt: r.name,
                      })),
                  ],
                }),
              },
            ],
            artwork: [],
            warnings: ["Mock baseline; no quality claim."],
          } as any,
          usage: { provider: "mock", calls: 1 },
        });
        jobs = new GenerationJobs(store, mock.provider, {
          viewerDirectory: resolve("dist/viewer"),
        });
        await jobs.initialize();
        job = await jobs.start(
          brief,
          source.id,
          {},
          source.metadata.updated,
          mode === "legacy-single-call" ? mode : undefined,
        );
        await jobs.whenIdle();
        job = await jobs.get(job.id);
      }
      await writeFile(join(runDir, "job.json"), JSON.stringify(job, null, 2));
      if (job!.stage !== "ready") throw Error(job!.error ?? job!.stage);
      const candidate = job!.candidate!;
      const protectedProse = source.chapters.every((c) =>
        candidate.project.chapters.some(
          (n) => n.id === c.id && n.narrative === c.narrative,
        ),
      );
      if (!protectedProse) throw Error("Original prose changed.");
      if (live) {
        for (const f of job!.workflow?.previews ?? []) {
          const response = await fetch(
            `${origin}/api/generation/jobs/${job!.id}/${f.path}`,
          );
          if (!response.ok) throw Error("Review artifact unavailable.");
          await writeFile(
            join(runDir, `${f.id}.png`),
            Buffer.from(await response.arrayBuffer()),
          );
        }
      } else {
        const renderer = new BrowserArtworkReviewRenderer(
          resolve("dist/viewer"),
          async (c, id) => {
            const staged = c.assets.find((a) => a.id === id);
            if (staged) return jobs!.asset(job!.id, staged.path);
            const s = source.sources.find((s) => s.id === id)!;
            return readFile(
              resolve(dirname(resolve(base, item.project)), (s as any).path),
            );
          },
          reviewArtifactStore(runDir),
        );
        const { listArtworkPlacements } =
          await import("@earth-stories/story-schema");
        const targets = listArtworkPlacements(candidate.project).map(
          (p) => p.target,
        );
        const receipt = await renderer.render(
          {
            candidate,
            targets,
            sourceContext: inspectArtworkContext(source, [], null),
            overview: true,
          },
          new AbortController().signal,
        );
        await writeFile(
          join(runDir, "render.json"),
          JSON.stringify(receipt, null, 2),
        );
      }
      results.push({
        mode,
        status: "passed",
        digest: candidate.digest,
        elapsedMs: Date.now() - started,
        calls:
          job!.workflow?.calls ??
          (live ? "unknown: legacy repair calls not retained" : 1),
        usage: job!.workflow?.usage ?? job!.usage,
        unknownUsage: job!.workflow?.unknownUsage ?? "legacy failures unknown",
        protectedProse,
      });
    } catch (error) {
      results.push({
        mode,
        status: "failed",
        elapsedMs: Date.now() - started,
        error: error instanceof Error ? error.message : "Evaluation failed",
        calls: job?.workflow?.calls ?? "unknown",
        usage: job?.workflow?.usage ?? job?.usage ?? "unknown",
      });
    } finally {
      await jobs?.close();
      if (temp) await rm(temp, { recursive: true, force: true });
    }
  }
  const order = randomInt(2) ? [1, 0] : [0, 1];
  for (const [label, index] of [
    ["A", order[0]],
    ["B", order[1]],
  ] as const) {
    const run = join(dir, results[index!]!.mode),
      blind = join(dir, label);
    await mkdir(blind, { recursive: true });
    let n = 0;
    async function copyImages(path: string) {
      for (const e of await readdir(path, { withFileTypes: true })) {
        if (e.isDirectory() && e.name === "previews")
          await copyImages(join(path, e.name));
        else if (e.name.endsWith(".png"))
          await copyFile(join(path, e.name), join(blind, `preview-${++n}.png`));
      }
    }
    await copyImages(run);
  }
  await writeFile(
    join(dir, "review-key.json"),
    JSON.stringify({
      A: results[order[0]!]!.mode,
      B: results[order[1]!]!.mode,
    }),
  );
  await writeFile(
    join(dir, "human-review.json"),
    JSON.stringify(
      {
        status: "not run",
        A: Object.fromEntries(report.rubric.map((r: string) => [r, null])),
        B: Object.fromEntries(report.rubric.map((r: string) => [r, null])),
        preference: null,
        correctionsA: null,
        correctionsB: null,
      },
      null,
      2,
    ),
  );
  report.cases.push({ id: item.id, results });
}
await writeFile(join(output, "report.json"), JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
if (
  report.cases.some((c: any) =>
    c.results.some((r: any) => r.status !== "passed"),
  )
)
  process.exitCode = 1;
