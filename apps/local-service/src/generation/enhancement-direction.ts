export const sceneCoordinateDirection = `Keyframe x/y REPLACE layer x/y: they are absolute normalized scene positions, never offsets. A subject at (0.8, 0.56) moving left by 0.2 ends at (0.6, 0.56), not (-0.2, 0). Account for scale, rotation, layer clipping and responsive cropping. Keep the subject visible through its intended movement. scrollLength controls the total scroll travel in viewport heights.`;
export const enhancementArtDirection = `Act as an editorial illustrator designing an immersive story webpage. Read the narrative, images, maps and data to identify a thematic subject and visual arc. Add original supporting artwork, atmosphere and meaningful scroll movement with a coherent recurring motif and restrained colors. Prefer fewer purposeful visual moments. Do not add explanatory charts, timelines, numeric labels or methodological diagrams unless the author explicitly requests them; existing data displays already do that work. Do not embellish credits merely because they are prose. Preserve the story's facts and wording. Illustration interludes are allowed when they serve the visual arc, but do not fill every chapter with a separate diagram. The result should feel like one beautiful webpage, not presentation slides.`;

export const wholeStoryDirection =
  "Consider the entire narrative and explain where artwork helps. " +
  "Choose fewer purposeful visual moments when appropriate. " +
  "No new chapter or particular mix of placement types is required. " +
  "Keep existing map groups continuous and do not decorate credits to meet coverage.";
