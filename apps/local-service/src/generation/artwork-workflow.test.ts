import { expect, it } from "vitest";
import {
  createArtworkScene,
  sceneSchema,
  type ArtworkWorkflowCheckpoint,
  type StoryTreatment,
  type StoryBrief,
  type RenderReceipt,
} from "@earth-stories/story-schema";
import { runArtworkWorkflow, validateReceipt } from "./artwork-workflow.js";
import { inspectArtworkContext } from "./artwork-tools.js";
import { digestBytes } from "./candidate.js";
import type { RoleRequest } from "./structured-model.js";
const brief: StoryBrief = {
  title: "Glacier",
  audience: "Public",
  takeaway: "",
  narrative: "Ice moves",
  visualDirection: "Glacier",
  references: [],
  requestedOutputs: ["illustration"],
};
export const treatment: StoryTreatment = {
  version: 1,
  direction: "Ice moves toward the sea",
  palette: "alpine",
  newStory: {
    title: "Glacier",
    description: "Illustration",
    chapters: [
      {
        id: "opening",
        title: "At the ice",
        narrative: "Original fixed narrative.",
      },
    ],
  },
  intents: [
    {
      id: "ice",
      changeId: "opening-art",
      sceneId: "ice-scene",
      name: "Glacier",
      subject: "Ice",
      purpose: "Introduce ice",
      sourceIds: [],
      composition: "Ice foreground",
      motion: "Move left",
    },
  ],
  groups: [
    {
      id: "opening-art",
      reason: "Introduce glacier",
      removeTargets: [],
      placements: [
        {
          kind: "chapter",
          chapterId: "opening",
          sceneId: "ice-scene",
          alt: "Glacier",
          caption: "Illustration",
        },
      ],
      insertedChapters: [],
      textEdits: [],
    },
  ],
  coverage: [
    {
      chapterId: "opening",
      reason: "Introduce subject",
      changeIds: ["opening-art"],
    },
  ],
};
export function buildResult() {
  return {
    intentId: "ice",
    scene: createArtworkScene(
      sceneSchema.parse({
        width: 1000,
        height: 600,
        layers: [
          {
            id: "ice",
            kind: "path",
            pathData: "M 0 0 L 1 0 L 1 1 Z",
            x: 0.1,
            keyframes: [
              { at: 0, x: 0.1, y: 0, scale: 1, opacity: 1, reveal: 1 },
              { at: 1, x: 0.2, y: 0, scale: 1, opacity: 1, reveal: 1 },
            ],
          },
        ],
      }),
      "ice-scene",
      "Glacier",
    ),
    alt: "Glacier",
    caption: "Illustration",
  };
}
function harness({ high = false, unavailable = false, failRole = "" } = {}) {
  let saved: ArtworkWorkflowCheckpoint | null = null,
    reviewCount = 0;
  const events: string[] = [];
  const store = {
    read: async () => structuredClone(saved),
    write: async (c: ArtworkWorkflowCheckpoint) => {
      saved = structuredClone(c);
    },
  };
  const renderer = {
    capability: async () => ({
      available: !unavailable,
      reason: "Chrome unavailable",
    }),
    fingerprint: async () => "b".repeat(64),
    image: async () => "data:image/png;base64,AA==",
    render: async ({ candidate, targets, overview }: any) => {
      events.push(overview ? "render:overview" : "render:ice");
      const receipt: RenderReceipt = {
        candidateDigest: candidate.digest,
        rendererDigest: "b".repeat(64),
        sceneDigests: {
          "ice-scene": digestBytes(
            JSON.stringify(candidate.project.artworkScenes[0]),
          ),
        },
        frames: [
          {
            id: `frame-${events.length}`,
            target: targets[0],
            view: "desktop",
            mode: overview ? "overview" : "still",
            progress: [0],
            artifactDigest: "c".repeat(64),
            path: `previews/${"c".repeat(64)}.png`,
          },
        ],
        unavailable: [],
      };
      return receipt;
    },
  };
  const session = {
    accountId: "account",
    modelId: "model",
    model: {
      invoke: async (req: RoleRequest) => {
        events.push(req.role);
        expect(saved?.attempts.at(-1)?.state).toBe("reserved");
        if (req.role === failRole) throw Error("Network unavailable");
        let value: unknown;
        if (req.role === "director") value = treatment;
        else if (req.role === "builder") value = buildResult();
        else {
          const content = (req.input[0] as any).content,
            data = JSON.parse(content[0].text),
            frameIds = data.frames.map((f: any) => f.id);
          value = {
            inspectedFrameIds: frameIds,
            findings:
              high && reviewCount++ === 0
                ? [
                    {
                      id: "crop",
                      sceneId: "ice-scene",
                      target: { kind: "chapter", id: "opening" },
                      layerIds: ["ice"],
                      frameIds,
                      category: "crop",
                      severity: "high",
                      observation: "Ice cropped",
                      correction: "Move it inward",
                    },
                  ]
                : [],
          };
        }
        return {
          text: JSON.stringify(value),
          usage: { input_tokens: 10, output_tokens: 5 },
        };
      },
    },
  };
  return {
    events,
    store,
    renderer,
    session,
    get saved() {
      return saved;
    },
    run: () =>
      runArtworkWorkflow(
        {
          brief,
          context: inspectArtworkContext(null, [], null),
          jobId: "test",
          createdAt: "2026-12-05T00:00:00.000Z",
          assets: [],
        },
        { session, renderer, store, now: () => 1000 },
        new AbortController().signal,
      ),
  };
}
it("builds, renders, reviews and repairs one assigned scene before final review", async () => {
  const h = harness({ high: true }),
    r = await h.run();
  expect(h.events).toEqual([
    "director",
    "builder",
    "render:ice",
    "reviewer",
    "builder",
    "render:ice",
    "reviewer",
    "render:overview",
    "reviewer",
  ]);
  expect(r.summary.reviewStatus).toBe("complete");
  expect(r.summary.calls).toBe(6);
  expect(r.summary.usage.input_tokens).toBe(60);
  expect(r.candidate.project.chapters[0]?.narrative).toBe(
    "Original fixed narrative.",
  );
  expect(h.saved?.budget.visualRevisions).toEqual({ ice: 1 });
});
it("spends no requests when preview capability is missing", async () => {
  const h = harness({ unavailable: true });
  await expect(h.run()).rejects.toThrow(/Chrome/);
  expect(h.events).toEqual([]);
});
it("retains failed reserved attempts and reuses valid completed direction on explicit retry", async () => {
  const h = harness({ failRole: "builder" });
  await expect(h.run()).rejects.toThrow(/Network/);
  expect(h.saved?.attempts.map((a) => a.state)).toEqual(["complete", "failed"]);
  await expect(h.run()).rejects.toThrow();
  expect(h.events).toEqual(["director", "builder", "builder"]);
  expect(h.saved?.budget.calls).toBe(1);
  expect(h.saved?.attempts).toHaveLength(3);
});
it("rejects stale render receipts", () => {
  expect(() =>
    validateReceipt(
      {
        candidateDigest: "a",
        rendererDigest: "b",
        frames: [],
        sceneDigests: {},
        unavailable: [],
      },
      { digest: "different" } as any,
      "b",
    ),
  ).toThrow(/Stale/);
});
it("cancellation cannot become a ready workflow", async () => {
  const h = harness(),
    controller = new AbortController();
  h.session.model.invoke = async () => {
    controller.abort();
    return {
      text: JSON.stringify(treatment),
      usage: { input_tokens: 3, output_tokens: 0 },
    };
  };
  await expect(
    runArtworkWorkflow(
      {
        brief,
        context: inspectArtworkContext(null, [], null),
        jobId: "test",
        createdAt: "2026-12-05T00:00:00.000Z",
        assets: [],
      },
      { ...h, now: () => 1000 },
      controller.signal,
    ),
  ).rejects.toThrow();
  expect(h.saved?.phase).not.toBe("complete");
  expect(h.saved?.attempts[0]?.usage).toEqual({
    input_tokens: 3,
    output_tokens: 0,
  });
});
it("accounts for invalid output before limiting structural repairs to two", async () => {
  const h = harness();
  h.session.model.invoke = async () => ({
    text: "not JSON",
    usage: { input_tokens: 7, output_tokens: 2 },
  });
  await expect(h.run()).rejects.toThrow(/structural/i);
  expect(h.saved?.budget.calls).toBe(3);
  expect(h.saved?.budget.structuralRepairs).toBe(2);
  expect(h.saved?.attempts.every((a) => a.usage?.input_tokens === 7)).toBe(
    true,
  );
});
it("invalidates saved direction after a renderer or account change", async () => {
  const h = harness({ failRole: "builder" });
  await expect(h.run()).rejects.toThrow();
  h.renderer.fingerprint = async () => "d".repeat(64);
  await expect(h.run()).rejects.toThrow();
  expect(h.events.filter((e) => e === "director")).toHaveLength(2);
  h.session.accountId = "another-account";
  await expect(h.run()).rejects.toThrow();
  expect(h.events.filter((e) => e === "director")).toHaveLength(3);
  expect(h.saved?.attempts).toHaveLength(6);
});
it("retains a structurally complete candidate with honest incomplete capture notes", async () => {
  const h = harness();
  h.renderer.render = async () => {
    throw Error("Capture failed");
  };
  const result = await h.run();
  expect(result.summary.reviewStatus).toBe("incomplete");
  expect(result.summary.notes.join(" ")).toMatch(/review incomplete/);
  expect(result.summary.findings).toEqual([]);
  expect(h.events).toEqual(["director", "builder"]);
});
it("rejects altered saved scene bytes before reusing them", async () => {
  const h = harness();
  await h.run();
  const previous = h.saved!;
  previous.scenes.ice!.scene.name = "Changed outside the workflow";
  await h.store.write(previous);
  await h.run();
  expect(h.events.filter((e) => e === "director")).toHaveLength(2);
  expect(h.saved?.scenes.ice?.scene.name).toBe("Glacier");
});
it("retains completed usage when account identity changes after a response", async () => {
  const h = harness();
  const session = {
    ...h.session,
    assertCurrent: () => {
      throw Error("Account changed");
    },
  };
  await expect(
    runArtworkWorkflow(
      {
        brief,
        context: inspectArtworkContext(null, [], null),
        jobId: "test",
        createdAt: "2026-12-05T00:00:00.000Z",
        assets: [],
      },
      { session, renderer: h.renderer, store: h.store, now: () => 1000 },
      new AbortController().signal,
    ),
  ).rejects.toThrow(/Account changed/);
  expect(h.saved?.attempts[0]?.usage?.input_tokens).toBe(10);
  expect(h.saved?.attempts[0]?.state).toBe("failed");
});
it("retains all declared supplied source files when a new composition uses only one layer", async () => {
  const h = harness(),
    originalInvoke = h.session.model.invoke;
  h.session.model.invoke = async (req) => {
    const r = await originalInvoke(req);
    const value = JSON.parse(r.text);
    if (req.role === "director")
      value.intents[0].sourceIds = ["original", "unused-layer"];
    if (req.role === "builder")
      value.scene = createArtworkScene(
        sceneSchema.parse({
          width: 1000,
          height: 600,
          layers: [
            {
              id: "image",
              kind: "image",
              sourceId: "original",
              alt: "Glacier",
            },
          ],
        }),
        "ice-scene",
        "Glacier",
      );
    return { ...r, text: JSON.stringify(value) };
  };
  const assets = ["original", "unused-layer"].map((id, i) => ({
    id,
    path: `assets/${String(i + 1).repeat(64)}.png`,
    digest: String(i + 1).repeat(64),
    sizeBytes: 1000,
    mediaType: "image/png" as const,
    model: "",
    prompt: "",
    origin: "supplied" as const,
    name: id,
  }));
  const references = assets.map((a) => ({
    id: a.id,
    name: a.id,
    classification: "background" as const,
    artwork: {
      sourceId: a.id,
      role: "layer" as const,
      width: 1000,
      height: 600,
      hasTransparency: true,
      digest: a.digest,
      sizeBytes: a.sizeBytes,
    },
  }));
  const result = await runArtworkWorkflow(
    {
      brief,
      context: inspectArtworkContext(null, references, null),
      jobId: "test",
      createdAt: "2026-12-05T00:00:00.000Z",
      assets,
    },
    {
      session: h.session,
      renderer: h.renderer,
      store: h.store,
      now: () => 1000,
    },
    new AbortController().signal,
  );
  expect(result.candidate.assets.map((a) => a.id)).toEqual([
    "original",
    "unused-layer",
  ]);
  expect(result.candidate.project.sources.map((s) => s.id)).toEqual([
    "original",
    "unused-layer",
  ]);
});
it.each(["overview", "constructor"])(
  "keeps scene %s separate from controller bookkeeping",
  async (name) => {
    const h = harness(),
      original = h.session.model.invoke;
    h.session.model.invoke = async (request) => {
      const response = await original(request),
        v = JSON.parse(response.text);
      if (request.role === "director") v.intents[0].id = name;
      if (request.role === "builder") v.intentId = name;
      return { ...response, text: JSON.stringify(v) };
    };
    const result = await h.run();
    expect(result.summary.reviewStatus).toBe("complete");
    expect(Object.keys(h.saved!.reviews)).toEqual([name, "_story"]);
  },
);

it.each(["capture", "reviewer"])(
  "continues building later scenes after the first scene's %s fails",
  async (failure) => {
    const h = harness();
    const direction = structuredClone(treatment);
    direction.newStory!.chapters.push({
      id: "ending",
      title: "At the sea",
      narrative: "Second fixed narrative.",
    });
    direction.intents.push({
      ...direction.intents[0]!,
      id: "sea",
      sceneId: "sea-scene",
      changeId: "ending-art",
    });
    direction.groups.push({
      ...structuredClone(direction.groups[0]!),
      id: "ending-art",
      placements: [
        {
          kind: "chapter",
          chapterId: "ending",
          sceneId: "sea-scene",
          alt: "Sea",
          caption: "Illustration",
        },
      ],
    });
    direction.coverage.push({
      chapterId: "ending",
      reason: "Complete the story",
      changeIds: ["ending-art"],
    });
    const originalInvoke = h.session.model.invoke;
    let builders = 0,
      reviews = 0,
      captures = 0;
    h.session.model.invoke = async (request) => {
      if (
        request.role === "reviewer" &&
        reviews++ === 0 &&
        failure === "reviewer"
      )
        throw Error("First review failed");
      const response = await originalInvoke(request);
      if (request.role === "director")
        return { ...response, text: JSON.stringify(direction) };
      if (request.role === "builder" && builders++ === 1) {
        const result = buildResult();
        result.intentId = "sea";
        result.scene.id = "sea-scene";
        return { ...response, text: JSON.stringify(result) };
      }
      return response;
    };
    const originalRender = h.renderer.render;
    h.renderer.render = async (input) => {
      if (captures++ === 0 && failure === "capture")
        throw Error("First capture failed");
      const receipt = await originalRender(input);
      receipt.sceneDigests = Object.fromEntries(
        input.candidate.project.artworkScenes.map((s: any) => [
          s.id,
          digestBytes(JSON.stringify(s)),
        ]),
      );
      return receipt;
    };
    const result = await h.run();
    expect(builders).toBe(2);
    expect(result.candidate.project.artworkScenes.map((s) => s.id)).toEqual([
      "ice-scene",
      "sea-scene",
    ]);
    expect(result.summary.reviewStatus).toBe("incomplete");
    expect(result.summary.notes.join(" ")).toMatch(/review incomplete/);
    expect(h.saved?.reviews.sea).toBeDefined();
    expect(h.saved?.reviews._story).toBeDefined();
    expect(h.saved?.reviews.ice).toBeUndefined();
  },
);

it("does not turn cancellation during scene capture into incomplete-but-ready artwork", async () => {
  const h = harness(),
    controller = new AbortController();
  h.renderer.render = async () => {
    controller.abort();
    throw Error("Capture interrupted");
  };
  await expect(
    runArtworkWorkflow(
      {
        brief,
        context: inspectArtworkContext(null, [], null),
        jobId: "test",
        createdAt: "2026-12-05T00:00:00.000Z",
        assets: [],
      },
      {
        session: h.session,
        renderer: h.renderer,
        store: h.store,
        now: () => 1000,
      },
      controller.signal,
    ),
  ).rejects.toThrow();
  expect(h.saved?.phase).not.toBe("complete");
  expect(h.events).toEqual(["director", "builder"]);
});
