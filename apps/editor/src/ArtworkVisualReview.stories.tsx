import type { Meta, StoryObj } from "@storybook/react-vite";
import { ArtworkVisualReview } from "./ArtworkVisualReview";
import { artworkReviewFixture } from "./artworkReviewFixtures";
const { job } = artworkReviewFixture();
job.workflow = {
  phase: "complete",
  scenesComplete: 1,
  sceneCount: 1,
  reviewStatus: "incomplete",
  reviewedDigest: job.candidate!.digest,
  findings: [
    {
      id: "crop",
      sceneId: "replacement",
      target: { kind: "chapter", id: "opening" },
      layerIds: [],
      frameIds: ["mobile"],
      category: "crop",
      severity: "high",
      observation: "The glacier’s leading edge is cropped on mobile.",
      correction: "Move the glacier inward and inspect the mobile preview.",
    },
  ],
  notes: ["This selected combination has not completed a whole-story review."],
  calls: 6,
  usage: { input_tokens: 1500, output_tokens: 800 },
  unknownUsage: 1,
};
const meta = {
  title: "Authoring/Artwork visual review",
  component: ArtworkVisualReview,
  args: { job },
} satisfies Meta<typeof ArtworkVisualReview>;
export default meta;
type Story = StoryObj<typeof meta>;
export const Unresolved: Story = {};
export const Complete: Story = {
  args: {
    job: {
      ...job,
      workflow: {
        ...job.workflow,
        reviewStatus: "complete",
        findings: [],
        notes: [],
      },
    },
  },
};
export const Narrow: Story = {
  parameters: { viewport: { defaultViewport: "mobile1" } },
  decorators: [
    (Story) => (
      <div style={{ width: 360, maxWidth: "100%" }}>
        <Story />
      </div>
    ),
  ],
};
