import { it, expect } from "vitest";
import { mkdtemp, mkdir, writeFile, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createCanvas } from "@napi-rs/canvas";
import { ProjectStore } from "@earth-stories/project-store";
import {
  parseStoryProject,
  reconcilePresentation,
  resetPresentation,
  type GenerationJob,
  type RenderReceipt,
  type StoryTreatment,
} from "@earth-stories/story-schema";
import { compileProject } from "@earth-stories/publisher/compile";
import { GenerationJobs } from "./jobs.js";
import { mockArtworkWorkflow } from "./workflow-fixture.js";
import { digestBytes } from "./candidate.js";
it("enhances mixed real local media, applies a derivative-backed presentation, reopens, edits and resets without losing content", async () => {
  const root = await mkdtemp(join(tmpdir(), "composition-integration-")),
    store = new ProjectStore(root),
    mock = mockArtworkWorkflow();
  const canvas = createCanvas(200, 200);
  canvas.getContext("2d").fillStyle = "#9fcfe1";
  canvas.getContext("2d").fillRect(0, 0, 200, 200);
  const original = await canvas.encode("png");
  canvas.getContext("2d").fillStyle = "#275979";
  canvas.getContext("2d").fillRect(0, 100, 200, 100);
  const derivative = await canvas.encode("png");
  let edits = 0;
  const provider = {
    ...mock.provider,
    workflowSession: async (
      ...args: Parameters<NonNullable<typeof mock.provider.workflowSession>>
    ) => {
      const session = await mock.provider.workflowSession!(...args);
      return {
        ...session,
        imageEditing: {
          edit: async () => {
            edits++;
            return { bytes: derivative, model: "deterministic-image-fixture" };
          },
        },
        model: {
          invoke: async (
            req: Parameters<typeof session.model.invoke>[0],
            signal: AbortSignal,
          ) => {
            const result = await session.model.invoke(req, signal);
            if (req.role !== "director") return result;
            const data = JSON.parse(
              (req.input[0] as { content: { text: string }[] }).content[0]!
                .text,
            );
            const t: StoryTreatment = JSON.parse(result.text),
              g = t.groups[0]!,
              intent = t.intents[0]!;
            t.derivatives = [
              {
                id: "retreat",
                name: "Late glacier",
                sourceId: data.context.references.find((r: any) => r.artwork)
                  ?.artwork.sourceId,
                prompt:
                  "Change the lower fjord water; retain the original canvas and visual style.",
              },
            ];
            intent.sourceIds = ["derived-retreat"];
            g.placements = [];
            g.presentation = {
              removeSectionIds: [],
              design: {
                font: "serif",
                density: "comfortable",
                surface: "paper",
                panel: "solid",
                textWidth: 58,
              },
              sections: [
                {
                  id: "shared",
                  name: "Ice and evidence",
                  sceneId: intent.sceneId,
                  layout: "overlay",
                  transition: "fade",
                  mobileLayout: "stacked",
                  steps: ["opening", "chart", "map"].map((id, i) => ({
                    id: `step-${i}`,
                    contentIds: [
                      `${id}:text`,
                      ...(id === "opening" ? [] : [`${id}:media`]),
                    ],
                    sceneProgress: i / 2,
                    mediaPlacement: i === 0 ? "inline" : "stage",
                  })),
                },
              ],
            };
            return { ...result, text: JSON.stringify(t) };
          },
        },
      };
    },
  };
  const renderer = {
    capability: async () => ({ available: true }),
    fingerprint: async () => "b".repeat(64),
    image: async () => "data:image/png;base64,AA==",
    render: async ({
      candidate,
      targets,
      overview,
    }: any): Promise<RenderReceipt> => ({
      candidateDigest: candidate.digest,
      rendererDigest: "b".repeat(64),
      targets,
      sceneDigests: Object.fromEntries(
        candidate.project.artworkScenes.map((s: any) => [
          s.id,
          digestBytes(JSON.stringify(s)),
        ]),
      ),
      frames: [
        {
          id: `frame-${candidate.digest}`,
          target: targets[0],
          view: "desktop",
          mode: overview ? "overview" : "still",
          progress: [0],
          artifactDigest: "c".repeat(64),
          path: `previews/${"c".repeat(64)}.png`,
        },
      ],
      unavailable: [],
    }),
  };
  const jobs = new GenerationJobs(store, provider, {
    viewerDirectory: root,
    renderer: () => renderer,
  });
  try {
    await store.initialize();
    await jobs.initialize();
    const created = await store.create({ title: "Mixed evidence" });
    const dir = await store.projectPath(created.id);
    await mkdir(join(dir, "assets"), { recursive: true });
    await writeFile(
      join(dir, "assets/values.csv"),
      "year,value\n2000,20\n2020,10\n",
    );
    await writeFile(
      join(dir, "assets/coast.geojson"),
      JSON.stringify({
        type: "FeatureCollection",
        features: [
          {
            type: "Feature",
            properties: { name: "Survey" },
            geometry: { type: "Point", coordinates: [0, 0] },
          },
        ],
      }),
    );
    const source = await store.save(
      created.id,
      parseStoryProject({
        ...created,
        sources: [
          {
            id: "values",
            kind: "csv",
            label: "Survey values",
            path: "assets/values.csv",
            delivery: "included",
            attribution: "Synthetic test survey",
          },
          {
            id: "coast",
            kind: "local-geojson",
            label: "Survey site",
            path: "assets/coast.geojson",
            delivery: "included",
            attribution: "Synthetic test location",
          },
        ],
        chapters: [
          {
            id: "opening",
            type: "prose",
            title: "Ice",
            narrative: "Original **words**.\n\nUnchanged observations.",
          },
          {
            id: "chart",
            type: "chart",
            title: "Measurements",
            narrative: "Measured values.",
            sourceId: "values",
            chartType: "line",
            xColumn: "year",
            yColumn: "value",
          },
          {
            id: "map",
            type: "map",
            title: "Location",
            narrative: "The survey location.",
            sourceId: "coast",
            camera: { center: [0, 0], zoom: 2 },
          },
          {
            id: "closing",
            type: "prose",
            title: "Closing",
            narrative: "A normal chapter after the shared visual.",
          },
        ],
      }),
    );
    const started = await jobs.start(
      {
        title: "Mixed evidence",
        audience: "Public",
        takeaway: "",
        narrative: "",
        visualDirection:
          "Use the reference style across the story and connect the evidence.",
        requestedOutputs: ["illustration", "animation"],
        references: [
          {
            kind: "upload",
            name: "Reference",
            classification: "visual-style",
            mediaType: "image/png",
            data: original.toString("base64"),
            artworkRole: "original",
            usage: "reference",
            allowDerivatives: true,
          },
        ],
        artworkScope: {
          mode: "add",
          chapterIds: source.chapters.map((c) => c.id),
          replacementTargets: [],
        },
      },
      source.id,
    );
    let ready: GenerationJob | undefined;
    for (let i = 0; i < 300; i++) {
      const job = await jobs.get(started.id);
      if (job.stage === "failed") throw Error(job.error ?? "Failed");
      if (job.stage === "ready") {
        ready = job;
        break;
      }
      await new Promise((r) => setTimeout(r, 10));
    }
    expect(ready?.stage).toBe("ready");
    expect(edits).toBe(1);
    expect(ready!.candidate!.project.chapters).toEqual(source.chapters);
    await jobs.accept(started.id, {
      expectedDigest: ready!.candidate!.digest,
      acknowledgeVisualFindings: true,
    });
    const reopened = await new ProjectStore(root).read(source.id);
    expect(reopened.presentation?.sections[0]?.steps).toHaveLength(3);
    expect(
      reopened.sources.find((s) => s.id === "derived-retreat")?.provenance
        .parentSourceId,
    ).toMatch(/^supplied-/);
    expect(
      JSON.parse(await readFile(join(dir, "story.json"), "utf8")).schema,
    ).toBe("earth-stories/project/v6");
    const next = structuredClone(reopened);
    next.chapters[0]!.narrative += "\n\nA later manual edit.";
    const edited = reconcilePresentation(reopened, next);
    await store.save(source.id, edited);
    const manifest = compileProject(edited);
    expect(manifest.presentation?.sections).toHaveLength(1);
    expect(manifest.assets.map((a) => a.id)).toEqual(
      expect.arrayContaining(["values", "coast", "derived-retreat"]),
    );
    const reset = resetPresentation(edited);
    expect(reset.chapters).toEqual(edited.chapters);
    expect(reset.sources).toEqual(edited.sources);
    expect(compileProject(reset).chapters).toEqual(manifest.chapters);
  } finally {
    await jobs.close();
    await rm(root, { recursive: true, force: true });
  }
});
