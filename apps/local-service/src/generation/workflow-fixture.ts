import {
  createArtworkScene,
  sceneSchema,
  type GenerationProvider,
  type StoryTreatment,
  type SceneIntent,
  type SceneBuildResult,
} from "@earth-stories/story-schema";
/** Deterministic integration fixture, explicitly not an illustration-quality model. */
export function mockArtworkWorkflow() {
  const events: string[] = [],
    built = new Map<string, number>();
  let firstReview = true;
  const provider: GenerationProvider = {
    configured: true,
    plan: async () => {
      throw Error("Use the explicit frozen baseline fixture.");
    },
    workflowSession: async () => ({
      accountId: "mock-account",
      modelId: "deterministic-fixture-v1",
      model: {
        invoke: async (req) => {
          events.push(req.role);
          const data = JSON.parse(
            (req.input[0] as { content: { text: string }[] }).content[0]!.text,
          );
          let output: unknown;
          if (req.role === "director") {
            const c = data.context,
              source = c.project,
              chapters = source?.chapters ?? [
                {
                  id: "opening",
                  title: "At the glacier",
                  narrative: "Synthetic glacier story.",
                },
              ];
            const selected =
              c.scope?.mode === "replace"
                ? c.scope.replacementTargets
                : [
                    {
                      kind: "chapter",
                      id: chapters.find(
                        (x: any) =>
                          x.type === undefined ||
                          ["prose", "illustrated"].includes(x.type),
                      )!.id,
                    },
                  ];
            const ids = selected.map(
              (_: any, i: number) =>
                `scene-${source?.artworkScenes.length ?? 0}-${i}`,
            );
            const t: StoryTreatment = {
              version: 1,
              direction:
                "A coherent glacier illustration with a moving foreground",
              palette: "alpine",
              newStory: source
                ? null
                : {
                    title: "Glacier",
                    description: "Synthetic evaluation",
                    chapters,
                  },
              intents: selected.map((_: any, i: number) => ({
                id: `intent-${i}`,
                changeId: `change-${i}`,
                sceneId: ids[i],
                name: `Glacier ${i + 1}`,
                subject: "Glacier",
                purpose: "Explain ice movement",
                sourceIds: c.allowedSourceIds,
                composition: "Foreground ice and distant coast",
                motion: "Ice shifts left",
              })),
              groups: selected.map((target: any, i: number) => ({
                id: `change-${i}`,
                reason: "Clarify the glacier",
                removeTargets: c.scope?.mode === "replace" ? [target] : [],
                placements: [
                  {
                    kind: "chapter",
                    chapterId: target.id,
                    sceneId: ids[i],
                    alt: "Glacier",
                    caption: "Synthetic illustration",
                  },
                ],
                insertedChapters: [],
                textEdits: [],
              })),
              coverage: (
                c.scope?.chapterIds ?? chapters.map((c: any) => c.id)
              ).map((id: string) => ({
                chapterId: id,
                reason: "Considered narrative",
                changeIds: selected.flatMap((t: any, i: number) =>
                  t.id === id ? [`change-${i}`] : [],
                ),
              })),
            };
            output = t;
          } else if (req.role === "builder") {
            const intent: SceneIntent = data.intent,
              n = (built.get(intent.id) ?? 0) + 1;
            built.set(intent.id, n);
            const layers = intent.sourceIds.length
              ? intent.sourceIds.map((sourceId, i) => ({
                  id: `image-${i}`,
                  kind: "image",
                  sourceId,
                  alt: `Prepared artwork ${i + 1}`,
                  x: 0,
                  y: 0,
                  width: 1,
                  height: 1,
                  keyframes: [
                    { at: 0, x: 0, y: 0, scale: 1, opacity: 1, reveal: 1 },
                    {
                      at: 1,
                      x: 0.04 * (i + 1),
                      y: 0,
                      scale: 1,
                      opacity: 1,
                      reveal: 1,
                    },
                  ],
                }))
              : [
                  {
                    id: "ice",
                    kind: "path",
                    pathData: "M 0 .8 L .2 .1 L .5 .5 L .7 0 L 1 .8 Z",
                    x: n === 1 ? 0.15 : 0.05,
                    keyframes: [
                      {
                        at: 0,
                        x: n === 1 ? 0.15 : 0.05,
                        y: 0,
                        scale: 1,
                        opacity: 1,
                        reveal: 1,
                      },
                      { at: 1, x: 0.25, y: 0, scale: 1, opacity: 1, reveal: 1 },
                    ],
                  },
                ];
            const result: SceneBuildResult = {
              intentId: intent.id,
              scene: createArtworkScene(
                sceneSchema.parse({ width: 1000, height: 600, layers }),
                intent.sceneId,
                intent.name,
              ),
              alt: "Glacier",
              caption: "Synthetic illustration",
            };
            output = result;
          } else {
            const ids = data.frames.map((f: any) => f.id),
              scene = data.scenes.at(-1),
              f = data.frames[0];
            output = {
              inspectedFrameIds: ids,
              findings: firstReview
                ? [
                    {
                      id: "crop",
                      sceneId: scene.id,
                      target: f.target,
                      layerIds: [scene.layers[0].id],
                      frameIds: [f.id],
                      category: "crop",
                      severity: "high",
                      observation: "Synthetic finding to exercise repair",
                      correction: "Move the foreground inward",
                    },
                  ]
                : [],
            };
            firstReview = false;
          }
          return { text: JSON.stringify(output), usage: null };
        },
      },
    }),
  };
  return { provider, events };
}
