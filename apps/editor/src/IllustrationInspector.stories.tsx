import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { artworkChapterSchema } from "@earth-stories/story-schema";
import { IllustrationInspector } from "./IllustrationInspector";
import "./editor.css";
const meta = { title: "Editor/Illustration description" } satisfies Meta;
export default meta;
function Example() {
  const [chapter, setChapter] = useState(() =>
    artworkChapterSchema.parse({
      id: "river",
      type: "illustrated",
      title: "River",
      narrative: "Follow the river.",
      alt: "A river reaching the sea",
      caption: "Illustration",
      sceneId: "river-artwork",
    }),
  );
  if (chapter.type !== "illustrated") return null;
  return (
    <div style={{ maxWidth: 360 }}>
      <IllustrationInspector chapter={chapter} onChange={setChapter} />
    </div>
  );
}
export const Default: StoryObj<typeof meta> = { render: () => <Example /> };
