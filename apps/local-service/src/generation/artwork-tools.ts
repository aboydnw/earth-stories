import {
  projectContent,
  applyArtworkEdit,
  listArtworkPlacements,
  resolveArtworkScene,
  setSceneMotion,
  parseStoryProject,
  type ArtworkScope,
  type StoryProject,
  type PreparedReference,
  type SceneEdit,
  type ArtworkTarget,
  type GenerationCandidate,
} from "@earth-stories/story-schema";
import { compileProject } from "@earth-stories/publisher/compile";
import { digestBytes } from "./candidate.js";
export { setSceneMotion };
export {
  compareArtworkChanges,
  buildArtworkCandidate as validateScopedArtworkCandidate,
} from "./artwork-changes.js";
export function inspectArtworkContext(
  project: StoryProject | null,
  references: PreparedReference[],
  scope: ArtworkScope | null,
) {
  if (
    references.length > 100 ||
    (project && JSON.stringify(project).length > 2 * 1024 * 1024)
  )
    throw Error("Story context exceeds the artwork workflow limit.");
  return {
    project,
    content: project ? projectContent(project) : [],
    imageEditing: false,
    references,
    scope,
    placements: project ? listArtworkPlacements(project) : [],
    allowedSourceIds: [
      ...new Set([
        ...(project?.sources
          .filter((s) => s.kind === "image")
          .map((s) => s.id) ?? []),
        ...references.flatMap((r) => (r.artwork ? [r.artwork.sourceId] : [])),
      ]),
    ],
    warnings: references.flatMap((r) =>
      (r.warnings ?? []).map((w) => `${r.name}: ${w}`),
    ),
  };
}
export type ArtworkContext = ReturnType<typeof inspectArtworkContext>;
export function editArtworkScene(
  project: StoryProject,
  target: ArtworkTarget,
  expectedDigest: string,
  edit: SceneEdit,
) {
  if (
    digestBytes(JSON.stringify(resolveArtworkScene(project, target))) !==
    expectedDigest
  )
    throw Error("Scene revision digest changed.");
  const result = applyArtworkEdit(project, target, edit, true);
  if (!result.ok) throw Error(result.message);
  return {
    project: result.project,
    digest: digestBytes(
      JSON.stringify(resolveArtworkScene(result.project, target)),
    ),
  };
}
export function validateArtworkCandidate(candidate: GenerationCandidate) {
  parseStoryProject(candidate.project);
  compileProject(candidate.project);
  const { digest, ...data } = candidate;
  if (digestBytes(JSON.stringify(data)) !== digest)
    throw Error("Candidate digest changed.");
}

/** Provider references are bounded thumbnails; original authored assets stay untouched. */
export async function workflowReferenceThumbnails(
  references: PreparedReference[],
): Promise<PreparedReference[]> {
  const { loadImage, createCanvas } = await import("@napi-rs/canvas");
  const result: PreparedReference[] = [];
  for (const reference of references) {
    if (!reference.image) {
      result.push(reference);
      continue;
    }
    if (!reference.image.startsWith("data:image/png;base64,"))
      throw Error("Review references must be prepared local PNG images.");
    const bytes = Buffer.from(
      reference.image.slice("data:image/png;base64,".length),
      "base64",
    );
    if (bytes.length > 20 * 1024 * 1024)
      throw Error("Review reference exceeds its size limit.");
    const image = await loadImage(bytes);
    if (image.width * image.height > 16 * 1024 * 1024)
      throw Error("Review reference dimensions exceed the limit.");
    const ratio = Math.min(1, 1400 / Math.max(image.width, image.height));
    if (ratio === 1) {
      result.push(reference);
      continue;
    }
    const canvas = createCanvas(
      Math.max(1, Math.round(image.width * ratio)),
      Math.max(1, Math.round(image.height * ratio)),
    );
    canvas.getContext("2d").drawImage(image, 0, 0, canvas.width, canvas.height);
    result.push({
      ...reference,
      image: `data:image/png;base64,${(await canvas.encode("png")).toString("base64")}`,
    });
  }
  return result;
}
