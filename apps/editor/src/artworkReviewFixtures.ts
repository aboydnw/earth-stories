import {
  generationJobSchema,
  type ArtworkChange,
} from "@earth-stories/story-schema";
import { makeArtworkProject } from "../../../packages/story-schema/src/test-fixtures/artwork.js";
export function artworkReviewFixture() {
  const source = makeArtworkProject(),
    scene = {
      ...structuredClone(source.artworkScenes[0]!),
      id: "replacement",
      name: "New opening",
    };
  const group: ArtworkChange = {
    id: "opening-change",
    reason: "Make the opening illustration clearer",
    scenes: [scene],
    removeTargets: [{ kind: "chapter", id: "opening" }],
    placements: [
      {
        kind: "chapter",
        chapterId: "opening",
        sceneId: scene.id,
        alt: "New opening",
        caption: "",
      },
    ],
    insertedChapters: [],
    textEdits: [],
  };
  const candidate = structuredClone(source);
  candidate.artworkScenes.push(scene);
  if (candidate.chapters[0]!.type === "illustrated")
    candidate.chapters[0]!.sceneId = scene.id;
  const job = generationJobSchema.parse({
    id: "review",
    stage: "ready",
    brief: {
      title: "Fjord",
      audience: "Public",
      takeaway: "",
      narrative: "",
      visualDirection: "Ice",
      references: [],
      requestedOutputs: ["illustration"],
    },
    enhancement: {
      projectId: source.id,
      sourceDigest: "a".repeat(64),
      warnings: [],
    },
    artworkScope: {
      mode: "replace",
      chapterIds: ["opening"],
      replacementTargets: group.removeTargets,
    },
    artworkChanges: {
      version: 1,
      sourceDigest: "a".repeat(64),
      groups: [group],
      selectedIds: [group.id],
    },
    artworkSummaries: [
      {
        id: group.id,
        reason: group.reason,
        kind: "replaced",
        chapterIds: ["opening"],
        before: group.removeTargets,
        after: group.removeTargets,
      },
    ],
    plan: null,
    assets: [],
    candidate: {
      project: candidate,
      assets: [],
      warnings: [],
      digest: "b".repeat(64),
    },
    error: null,
    createdAt: "2026-12-05T00:00:00Z",
    updatedAt: "2026-12-05T00:00:00Z",
    usage: [],
    acceptance: null,
  });
  return { source, job };
}
