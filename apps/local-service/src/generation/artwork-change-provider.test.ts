import { expect, it, vi } from "vitest";
import { makeArtworkProject } from "../../../../packages/story-schema/src/test-fixtures/artwork.js";
import {
  type ArtworkChange,
  type ArtworkScope,
} from "@earth-stories/story-schema";
import { ChatGPTProvider } from "./chatgpt-provider.js";
it("sends protected context and an explicit replacement allowlist without placement quotas", async () => {
  const source = makeArtworkProject(),
    scope: ArtworkScope = {
      mode: "replace",
      chapterIds: ["opening"],
      replacementTargets: [{ kind: "sequence", id: "fjord-sequence" }],
    };
  const scene = { ...source.artworkScenes[0]!, id: "new-scene" };
  const group: ArtworkChange = {
    id: "one",
    reason: "One purposeful opening scene",
    scenes: [scene],
    removeTargets: scope.replacementTargets,
    placements: [
      {
        kind: "sequence",
        sequence: { ...source.visualSequences![0]!, sceneId: scene.id },
      },
    ],
    insertedChapters: [],
    textEdits: [],
  };
  const output = {
    groups: [group],
    consideredChapters: [
      {
        chapterId: "opening",
        reason:
          "The opening carries the visual narrative; no interlude is needed.",
      },
    ],
    warnings: [],
  };
  const fetcher = vi.fn(async (url: URL | RequestInfo, _init?: RequestInit) =>
    String(url).endsWith("/models")
      ? Response.json({
          models: [
            { slug: "model", display_name: "Model", visibility: "list" },
          ],
        })
      : new Response(
          `event: response.output_text.delta\ndata: ${JSON.stringify({ type: "response.output_text.delta", delta: JSON.stringify(output) })}\n\nevent: response.completed\ndata: ${JSON.stringify({ type: "response.completed", response: { usage: { output_tokens: 40 } } })}\n\n`,
          { headers: { "content-type": "text/event-stream" } },
        ),
  );
  const connection = {
    status: () => ({ configured: true }),
    access: async () => ({ token: "private", accountId: "account" }),
  };
  const provider = new ChatGPTProvider(connection as never, { fetcher });
  const result = await provider.planArtwork(
    {
      title: "Fjord",
      audience: "Public",
      takeaway: "",
      narrative: "",
      visualDirection: "Ice",
      visualTreatment: "whole-story",
      references: [],
      requestedOutputs: ["illustration"],
    },
    [],
    new AbortController().signal,
    source,
    scope,
  );
  expect(result.groups).toHaveLength(1);
  expect(result.groups[0]!.insertedChapters).toEqual([]);
  const body = JSON.parse(
    fetcher.mock.calls.find(([url]) => String(url).endsWith("/responses"))![1]!
      .body as string,
  );
  expect(body.instructions).toContain("No new chapter or particular mix");
  expect(JSON.parse(body.input[0].content[0].text)).toMatchObject({
    existingStory: { sources: source.sources },
    scope,
  });
  expect(
    fetcher.mock.calls.filter(([url]) => String(url).endsWith("/responses")),
  ).toHaveLength(1);
});
