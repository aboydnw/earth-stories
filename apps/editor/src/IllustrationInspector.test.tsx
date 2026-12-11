// @vitest-environment jsdom
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { EarthStoriesProvider } from "@earth-stories/ui";
import { artworkChapterSchema } from "@earth-stories/story-schema";
import { IllustrationInspector } from "./IllustrationInspector";
afterEach(cleanup);
it("edits chapter descriptions without replacing scene identity", () => {
  const chapter = artworkChapterSchema.parse({
    id: "a",
    type: "illustrated",
    title: "Water",
    narrative: "",
    alt: "",
    sceneId: "river-scene",
  });
  if (chapter.type !== "illustrated") throw Error("fixture");
  const onChange = vi.fn();
  render(
    <EarthStoriesProvider>
      <IllustrationInspector
        chapter={chapter}
        sources={[]}
        sourceUsage={{}}
        onChange={onChange}
        onEditSource={() => {}}
        onAddData={() => {}}
      />
    </EarthStoriesProvider>,
  );
  fireEvent.change(screen.getByLabelText("Alternative description"), {
    target: { value: "A river reaching the sea" },
  });
  expect(onChange).toHaveBeenLastCalledWith(
    expect.objectContaining({
      alt: "A river reaching the sea",
      sceneId: chapter.sceneId,
    }),
  );
});
