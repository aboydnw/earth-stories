import assert from "node:assert/strict";
import { mkdtemp, readFile, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { resolve, join } from "node:path";
import {
  parseStoryProject,
  type GenerationCandidate,
} from "@earth-stories/story-schema";
import {
  BrowserArtworkReviewRenderer,
  reviewArtifactStore,
} from "../apps/local-service/src/generation/artwork-review-renderer.js";
import { inspectArtworkContext } from "../apps/local-service/src/generation/artwork-tools.js";
import { digestBytes } from "../apps/local-service/src/generation/candidate.js";
import { ProjectStore } from "@earth-stories/project-store";
import { GenerationJobs } from "../apps/local-service/src/generation/jobs.js";
import { mockArtworkWorkflow } from "../apps/local-service/src/generation/workflow-fixture.js";
import { createCanvas, loadImage } from "@napi-rs/canvas";
const root = await mkdtemp(join(tmpdir(), "earth-workflow-proof-"));
const project = parseStoryProject(
  JSON.parse(
    await readFile(
      resolve("fixtures/illustration-workflow/story.json"),
      "utf8",
    ),
  ),
);
const moving = project.artworkScenes.find(
  (s) => s.id === project.visualSequences![0]!.sceneId,
)!.layers[0]!;
moving.keyframes = [
  { at: 0, x: 0, y: 0, scale: 1, opacity: 1, reveal: 1 },
  { at: 1, x: 0.3, y: 0, scale: 1, opacity: 1, reveal: 1 },
];
const data = { project, assets: [], warnings: [] },
  candidate: GenerationCandidate = {
    ...data,
    digest: digestBytes(JSON.stringify(data)),
  };
const artifacts = reviewArtifactStore(root),
  renderer = new BrowserArtworkReviewRenderer(
    resolve("dist/viewer"),
    async (_c, id) => {
      const s = project.sources.find((s) => s.id === id);
      assert(s && "path" in s && s.path);
      return readFile(resolve("fixtures/illustration-workflow", s.path));
    },
    artifacts,
  );
const controller = new AbortController();
const capability = await renderer.capability(controller.signal);
assert.equal(capability.available, true, capability.reason);
const target = {
  kind: "sequence" as const,
  id: project.visualSequences![0]!.id,
};
const receipt = await renderer.render(
  {
    candidate,
    targets: [target],
    sourceContext: inspectArtworkContext(project, [], null),
  },
  controller.signal,
);
assert.equal(receipt.frames.length, 4);
assert.equal(
  receipt.unavailable.length,
  0,
  JSON.stringify(receipt.unavailable),
);
assert.equal(receipt.candidateDigest, candidate.digest);
for (const frame of receipt.frames) {
  const img = await loadImage(await artifacts.read(frame));
  assert.equal(
    img.width,
    frame.view === "mobile" && frame.mode === "still" ? 390 : 1400,
  );
  assert(img.height <= 1400);
  assert.equal(frame.progress.length, frame.mode === "motion-sheet" ? 5 : 1);
}
const motion = receipt.frames.find(
    (f) => f.view === "desktop" && f.mode === "motion-sheet",
  )!,
  img = await loadImage(await artifacts.read(motion));
const tile = (index: number) => {
  const c = createCanvas(280, img.height - 26);
  c.getContext("2d").drawImage(
    img,
    index * 280,
    26,
    280,
    img.height - 26,
    0,
    0,
    280,
    img.height - 26,
  );
  return digestBytes(c.toBuffer("image/png"));
};
assert.notEqual(
  tile(0),
  tile(4),
  "Beginning and ending pixels should differ for the moving artwork.",
);
const overview = await renderer.render(
  {
    candidate,
    targets: [target, { kind: "chapter", id: project.chapters[0]!.id }],
    sourceContext: inspectArtworkContext(project, [], null),
    overview: true,
  },
  controller.signal,
);
assert.equal(overview.frames.length, 2);
const store = new ProjectStore(join(root, "projects")),
  mock = mockArtworkWorkflow(),
  jobs = new GenerationJobs(store, mock.provider, {
    viewerDirectory: resolve("dist/viewer"),
  });
await store.initialize();
await jobs.initialize();
try {
  const brief = {
    title: "Glacier",
    audience: "Public",
    takeaway: "",
    narrative: "",
    visualDirection: "Glacier",
    references: [],
    requestedOutputs: ["illustration", "animation"],
  };
  let job = await jobs.start(brief);
  await jobs.whenIdle();
  job = await jobs.get(job.id);
  assert.equal(job.stage, "ready", job.error ?? "");
  assert.equal(job.workflow?.calls, 6);
  assert.equal(job.workflow?.reviewStatus, "complete");
  const accepted = await jobs.accept(job.id, {
      expectedDigest: job.candidate!.digest,
      acknowledgeVisualFindings: true,
    }),
    original = await store.read(accepted.projectId);
  let replacement = await jobs.start(
    {
      ...brief,
      artworkScope: {
        mode: "replace",
        chapterIds: ["opening"],
        replacementTargets: [{ kind: "chapter", id: "opening" }],
      },
    },
    original.id,
  );
  await jobs.whenIdle();
  replacement = await jobs.get(replacement.id);
  assert.equal(replacement.stage, "ready", replacement.error ?? "");
  await jobs.accept(replacement.id, {
    expectedDigest: replacement.candidate!.digest,
    acknowledgeVisualFindings: true,
  });
  await jobs.discard(replacement.id);
  const revisions = await store.artworkRevisions(original.id);
  assert.equal(revisions.length, 1);
  const current = await store.read(original.id);
  const restored = await store.restoreArtworkPreview(
    original.id,
    revisions[0]!.id,
    {
      expectedUpdated: current.metadata.updated,
      target: { kind: "chapter", id: "opening" },
    },
  );
  assert.equal(restored.kind, "restore");
  await writeFile(
    join(root, "workflow-evidence.json"),
    JSON.stringify(
      {
        events: mock.events,
        creation: job.workflow,
        replacement: replacement.workflow,
        recoveryAfterDiscard: true,
      },
      null,
      2,
    ),
  );
} finally {
  await jobs.close();
  await rm(join(root, "projects"), { recursive: true, force: true });
}
await writeFile(
  join(root, "receipt.json"),
  JSON.stringify({ receipt, overview }, null, 2),
);
console.log(
  JSON.stringify(
    {
      status: "passed",
      provider: "explicit mock roles; actual shared-viewer capture",
      desktop: [1440, 900],
      mobile: [390, 844],
      motionSamples: [0, 0.25, 0.5, 0.75, 1],
      distinctMotionPixels: true,
      unauthorizedResources: receipt.unavailable,
      artifacts: root,
    },
    null,
    2,
  ),
);
