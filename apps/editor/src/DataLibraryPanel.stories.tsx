import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { storyProjectSchema } from "@earth-stories/story-schema";
import { ActionButton, PanelShell } from "@earth-stories/ui";
import { DataLibraryPanel } from "./DataLibraryPanel";

const project = storyProjectSchema.parse({
  schema: "earth-stories/project/v3",
  id: "library-story",
  metadata: {
    title: "River survey",
    description: "",
    author: null,
    created: "2026-12-12T00:00:00Z",
    updated: "2026-12-12T00:00:00Z",
  },
  basemap: {
    id: "neutral",
    label: "Neutral",
    styleUrl: "https://example.com/style.json",
    attribution: null,
  },
  sources: [],
  chapters: [{ id: "opening", type: "prose", title: "Opening", narrative: "" }],
});
function Library({
  loading = false,
  error = null,
}: {
  loading?: boolean;
  error?: string | null;
}) {
  const [open, setOpen] = useState(true);
  const [search, setSearch] = useState("");
  return (
    <>
      <ActionButton onClick={() => setOpen(true)}>Choose data</ActionButton>
      <PanelShell open={open} title="Choose data" onOpenChange={setOpen}>
        <div className="data-panel">
          <DataLibraryPanel
            project={project}
            workspaceSources={[]}
            connections={[]}
            target={null}
            search={search}
            onSearch={setSearch}
            loading={loading}
            error={error}
            onSelect={() => {}}
            onSelectShared={() => {}}
            onSelectExample={() => {}}
            onEdit={() => {}}
            onRemove={() => {}}
          >
            <p>
              Upload a file or connect a public source to start your library.
            </p>
          </DataLibraryPanel>
        </div>
      </PanelShell>
    </>
  );
}
const meta = {
  title: "Editor/Data library dialog",
  component: Library,
} satisfies Meta<typeof Library>;
export default meta;
type Story = StoryObj<typeof meta>;
export const Empty: Story = {};
export const Loading: Story = { args: { loading: true } };
export const Unavailable: Story = {
  args: {
    error: "Shared data is unavailable. Your story data remains available.",
  },
};
