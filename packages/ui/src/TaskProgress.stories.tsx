import type { Meta, StoryObj } from "@storybook/react-vite";
import { TaskProgress } from "./TaskProgress";
const meta = {
  title: "Patterns/Task progress",
  component: TaskProgress,
  args: {
    title: "Results_Wasco_25.tif",
    label: "Dataset import",
    steps: [
      {
        id: "copy",
        label: "Copy file",
        state: "active",
        detail: "60.1 MB of 141.7 MB",
        progress: { value: 60.1, total: 141.7, label: "File transfer" },
      },
      { id: "prepare", label: "Convert to COG", state: "waiting" },
      { id: "verify", label: "Validate COG", state: "waiting" },
      { id: "ready", label: "Ready", state: "waiting" },
    ],
  },
} satisfies Meta<typeof TaskProgress>;
export default meta;
type Story = StoryObj<typeof meta>;
export const Copying: Story = {};
export const Preparing: Story = {
  args: {
    steps: meta.args.steps.map((step, index) => ({
      ...step,
      state: index === 0 ? "complete" : index === 1 ? "active" : "waiting",
      detail: index === 1 ? "Your original is preserved." : undefined,
      progress: undefined,
    })),
  },
};
export const Failed: Story = {
  args: {
    steps: [
      { id: "copy", label: "Copy file", state: "complete" },
      {
        id: "prepare",
        label: "Convert to COG",
        state: "failed",
        detail: "Preparation stopped. Retry or use the original.",
      },
    ],
  },
};
export const Complete: Story = {
  args: {
    steps: meta.args.steps.map((step) => ({
      ...step,
      state: "complete",
      detail: undefined,
      progress: undefined,
    })),
  },
};
export const Narrow: Story = {
  ...Preparing,
  decorators: [
    (Story) => (
      <div style={{ width: 240 }}>
        <Story />
      </div>
    ),
  ],
};
