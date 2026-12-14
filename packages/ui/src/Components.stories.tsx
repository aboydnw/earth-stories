import type { Meta, StoryObj } from "@storybook/react-vite";
import { Archive, FloppyDisk, Plus } from "@phosphor-icons/react";
import { Grid, Stack } from "@chakra-ui/react";
import { ActionButton, IconButton, SectionHeader, StatusNotice } from "./index";

const meta = { title: "Components/Product UI" } satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

export const Actions: Story = {
  render: () => (
    <Stack align="start" gap="4">
      <ActionButton variant="solid">
        <Plus />
        Create story
      </ActionButton>
      <ActionButton variant="surface">
        <FloppyDisk />
        Save changes
      </ActionButton>
      <ActionButton variant="ghost">
        <Archive />
        View publication
      </ActionButton>
      <ActionButton variant="surface" disabled>
        Unavailable
      </ActionButton>
    </Stack>
  ),
};

export const Feedback: Story = {
  render: () => (
    <Grid gap="3" maxW="680px">
      <StatusNotice tone="success">Publication is ready.</StatusNotice>
      <StatusNotice tone="warning">
        One connected source requires network access.
      </StatusNotice>
      <StatusNotice tone="danger">A local asset is missing.</StatusNotice>
      <StatusNotice>Files remain on this computer.</StatusNotice>
    </Grid>
  ),
};

export const SectionHeading: Story = {
  render: () => (
    <SectionHeader
      eyebrow="Local project"
      title="Notes from the river edge"
      description="Edit the story, preview the shared reader, and publish a portable static site."
    />
  ),
};

/** Complete action states, including wrapping labels in a narrow inspector. */
export const ActionStates: Story = {
  render: () => (
    <Stack gap="4" maxW="320px" align="start">
      <ActionButton variant="solid">Publish story</ActionButton>
      <ActionButton variant="surface">Add layer</ActionButton>
      <ActionButton variant="ghost">Reset to shared defaults</ActionButton>
      <ActionButton variant="ghost" tone="danger">
        Remove layer
      </ActionButton>
      <ActionButton variant="surface" tone="danger">
        Discard pending changes
      </ActionButton>
      <ActionButton variant="solid" tone="danger">
        Delete story
      </ActionButton>
      <ActionButton variant="surface" aria-pressed>
        Selected artwork group
      </ActionButton>
      <ActionButton variant="surface" disabled>
        Preview unavailable
      </ActionButton>
      <ActionButton variant="solid" loading loadingText="Saving story">
        Save story
      </ActionButton>
      <IconButton variant="ghost" size="sm" label="Add a layer">
        <Plus aria-hidden="true" />
      </IconButton>
      <ActionButton variant="surface" size="sm">
        Replace the unavailable rainfall layer with another source
      </ActionButton>
      <ActionButton variant="surface" size="lg">
        Choose a file
      </ActionButton>
      <StatusNotice tone="danger">
        Could not save. Your edits are still here.
      </StatusNotice>
      <ActionButton variant="surface">Try saving again</ActionButton>
    </Stack>
  ),
};
