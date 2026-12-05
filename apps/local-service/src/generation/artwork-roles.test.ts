import { it, expect } from "vitest";
import { assertSceneScope, assertReviewScope } from "./artwork-roles.js";
import {
  createArtworkScene,
  sceneSchema,
  type SceneIntent,
} from "@earth-stories/story-schema";
const intent: SceneIntent = {
  id: "ice",
  changeId: "ice",
  sceneId: "ice-scene",
  name: "Glacier",
  subject: "Ice",
  purpose: "Explain retreat",
  sourceIds: [],
  composition: "Foreground ice",
  motion: "Retreat",
};
it("rejects changed scene identity and unknown image authority", () => {
  const scene = createArtworkScene(
    sceneSchema.parse({ width: 1000, height: 600, layers: [] }),
    "ice-scene",
    "Glacier",
  );
  expect(() =>
    assertSceneScope(
      { intentId: "other", scene, alt: "", caption: "" },
      intent,
    ),
  ).toThrow(/identity/);
  scene.layers = [
    {
      ...sceneSchema.parse({
        width: 1000,
        height: 600,
        layers: [
          { id: "image", kind: "image", sourceId: "secret", alt: "Ice" },
        ],
      }).layers[0]!,
      name: "Ice",
      hidden: false,
      locked: false,
      origin: { kind: "generated" },
    } as any,
  ];
  expect(() =>
    assertSceneScope({ intentId: "ice", scene, alt: "", caption: "" }, intent),
  ).toThrow(/sources/);
});
it("rejects invented frame evidence", () => {
  expect(() =>
    assertReviewScope(
      { findings: [], inspectedFrameIds: ["invented"] },
      {
        frames: [],
        sceneDigests: {},
        candidateDigest: "a".repeat(64),
        rendererDigest: "b".repeat(64),
        unavailable: [],
      },
      [],
    ),
  ).toThrow(/frame/);
});
