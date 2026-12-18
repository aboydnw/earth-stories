import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { Button, Stack, Text } from "@chakra-ui/react";
import {
  DataSourceRow,
  OverflowMenu,
  ActionButton,
  ItemCard,
  ItemActions,
  ReorderActions,
  BrandSpinner,
  CollapsibleSection,
  ConfirmDialog,
  InspectorSection,
  PanelShell,
} from "./index";

const meta = { title: "Components/Structure and overlays" } satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

export const InspectorSections: Story = {
  render: () => (
    <Stack maxW="360px">
      <InspectorSection
        title="Map appearance"
        description="Controls use compact inspector density."
      >
        <Text>Layer and legend controls belong here.</Text>
      </InspectorSection>
      <CollapsibleSection title="Advanced filtering">
        <Text>Values remain intact while this section is collapsed.</Text>
      </CollapsibleSection>
    </Stack>
  ),
};

export const Loading: Story = {
  render: () => (
    <BrandSpinner size="md" label="Loading data on this computer" />
  ),
};

export const Confirmation: Story = {
  render: function Render() {
    const [open, setOpen] = useState(true);
    return (
      <>
        <Button onClick={() => setOpen(true)}>Open confirmation</Button>
        <ConfirmDialog
          open={open}
          title="Remove River survey?"
          description="The story remains recoverable in the local trash folder."
          confirmLabel="Remove story"
          onConfirm={() => setOpen(false)}
          onOpenChange={setOpen}
        />
      </>
    );
  },
};

export const Panel: Story = {
  render: function Render() {
    const [open, setOpen] = useState(true);
    return (
      <>
        <Button onClick={() => setOpen(true)}>Open panel</Button>
        <PanelShell
          open={open}
          eyebrow="Publication workshop"
          title="Review this release"
          onOpenChange={setOpen}
          footer={<Button>Continue</Button>}
        >
          <Text>
            Blocking findings, network dependencies, and build options share one
            focus-managed shell.
          </Text>
        </PanelShell>
      </>
    );
  },
};

export const LongPanelTitle: Story = {
  render: function Render() {
    const [open, setOpen] = useState(true);
    return (
      <>
        <Button variant="surface" onClick={() => setOpen(true)}>
          Open layer settings
        </Button>
        <PanelShell
          open={open}
          title="Layer settings: Country boundaries and regional administrative areas"
          onOpenChange={setOpen}
        >
          <Text>
            The title wraps while the close button stays reachable on a narrow
            screen.
          </Text>
        </PanelShell>
      </>
    );
  },
};

export const OrderedCards: Story = {
  render: function Render() {
    const [items, setItems] = useState([
      "Opening",
      "A longer chapter or layer title that wraps naturally",
      "Map",
    ]);
    const [selected, setSelected] = useState("Opening");
    return (
      <div style={{ width: 280, maxWidth: "100%" }}>
        {items.map((title, index) => (
          <ItemCard key={title} selected={selected === title}>
            <button
              type="button"
              onClick={() => setSelected(title)}
              style={{ padding: 12, width: "100%", textAlign: "left" }}
              aria-current={selected === title ? "true" : undefined}
            >
              {title}
            </button>
            {selected === title && (
              <ItemActions label={`Actions for ${title}`}>
                <ReorderActions
                  label={title}
                  index={index}
                  count={items.length}
                  onMove={(direction) =>
                    setItems((current) => {
                      const next = [...current];
                      [next[index], next[index + direction]] = [
                        next[index + direction]!,
                        next[index]!,
                      ];
                      return next;
                    })
                  }
                />
              </ItemActions>
            )}
          </ItemCard>
        ))}
      </div>
    );
  },
};

export const DatasetActions: Story = {
  render: () => (
    <div className="data-list" style={{ maxWidth: 1000 }}>
      <div className="data-list__header">
        <span>Name</span>
        <span>Type</span>
        <span>Source</span>
        <span>Used in</span>
        <span>Actions</span>
      </div>
      {[
        "Land cover with a long dataset filename.tif",
        "Elevation",
        "Remote boundaries",
      ].map((label, index) => (
        <DataSourceRow
          key={label}
          label={label}
          kind={index === 2 ? "pmtiles" : "cog"}
          usage={
            <ActionButton type="button" variant="ghost">
              {index} {index === 1 ? "story" : "stories"}
            </ActionButton>
          }
          delivery={index === 2 ? "Web connection" : "Shared local file"}
          onOpen={() => {}}
          actions={
            <OverflowMenu
              label={`Actions for ${label}`}
              actions={[
                { label: "Edit details", onSelect: () => {} },
                ...(index === 2
                  ? [
                      {
                        label: "Open source",
                        href: "https://example.com/data.pmtiles",
                        external: true,
                      },
                    ]
                  : [
                      {
                        label: "Download original",
                        href: "/example-original.tif",
                        download: true,
                      },
                    ]),
                {
                  label: index === 2 ? "Remove connection…" : "Delete dataset…",
                  danger: true,
                  onSelect: () => {},
                },
              ]}
            />
          }
        />
      ))}
    </div>
  ),
};

export const CancelUpload: Story = {
  render: function Render() {
    const [open, setOpen] = useState(true);
    return (
      <>
        <ActionButton
          type="button"
          variant="surface"
          onClick={() => setOpen(true)}
        >
          Cancel upload
        </ActionButton>
        <ConfirmDialog
          open={open}
          title="Cancel upload and remove files?"
          description="This stops upload and preparation and removes every dataset in this new batch, including files that are already ready. Original files on your computer and existing datasets are not removed."
          confirmLabel="Cancel upload and remove files"
          cancelLabel="Keep uploading"
          onConfirm={() => setOpen(false)}
          onOpenChange={setOpen}
        />
      </>
    );
  },
};
