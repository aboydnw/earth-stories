import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import {
  parseStoryProject,
  type StoryProject,
} from "@earth-stories/story-schema";
import { StoryPresentationEditor } from "./StoryPresentationEditor";
const project = parseStoryProject({
  schema: "earth-stories/project/v4",
  id: "appearance",
  metadata: {
    title: "Field notes",
    description: "A manually authored story",
    created: "2026-12-07T00:00:00Z",
    updated: "2026-12-07T00:00:00Z",
  },
  basemap: {
    id: "base",
    label: "Base",
    styleUrl: "https://example.com/style.json",
  },
  sources: [],
  chapters: [
    {
      id: "intro",
      type: "prose",
      title: "Arrival",
      narrative: "The original introduction.",
    },
    {
      id: "change",
      type: "prose",
      title: "Change",
      narrative: "The original observations.",
    },
  ],
});
function Editable({ project: initial }: { project: StoryProject }) {
  const [p, setP] = useState(initial);
  return <StoryPresentationEditor project={p} onChange={setP} />;
}
const meta = {
  title: "Editor/Story appearance",
  component: StoryPresentationEditor,
  args: { project, onChange: () => {} },
  render: (args) => <Editable project={args.project} />,
} satisfies Meta<typeof StoryPresentationEditor>;
export default meta;
export const Basic: StoryObj<typeof meta> = {};
export const Narrow: StoryObj<typeof meta> = {
  decorators: [
    (Story) => (
      <div style={{ width: 320 }}>
        <Story />
      </div>
    ),
  ],
};
export const SharedVisual: StoryObj<typeof meta> = {
  args: {
    project: {
      ...project,
      presentation: {
        version: 1,
        sections: [
          {
            id: "shared",
            name: "Arrival and change",
            layout: "side-by-side",
            sceneId: null,
            transition: "fade",
            mobileLayout: "stacked",
            steps: [
              {
                id: "one",
                contentIds: ["intro:text"],
                sceneProgress: 0,
                mediaPlacement: "inline",
              },
              {
                id: "two",
                contentIds: ["change:text"],
                sceneProgress: 1,
                mediaPlacement: "inline",
              },
            ],
          },
        ],
      },
    },
  },
};

export const Empty: StoryObj<typeof meta> = {
  args: { project: { ...project, chapters: [] } },
};
export const ReducedMotion: StoryObj<typeof meta> = {
  ...SharedVisual,
  parameters: { chromatic: { prefersReducedMotion: "reduce" } },
};
export const OverlappingSelection: StoryObj<typeof meta> = {
  ...SharedVisual,
  play: async ({ canvasElement }) => {
    Array.from(canvasElement.querySelectorAll("button"))
      .find((b) => b.textContent === "Advanced presentation")
      ?.click();
    await new Promise((resolve) => setTimeout(resolve, 0));
    Array.from(canvasElement.querySelectorAll("button"))
      .find((b) => b.textContent === "Create shared visual")
      ?.click();
  },
};
