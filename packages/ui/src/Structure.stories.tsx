import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { Button, Stack, Text } from "@chakra-ui/react";
import {
  DataSourceRow,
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
    <Stack maxW="900px">
      <Text>Dataset opening and actions use separate keyboard targets.</Text>
      <DataSourceRow
        label="Land cover"
        kind="cog"
        usage="0 stories"
        delivery="Local file"
        onOpen={() => {}}
        actions={
          <>
            <a href="/example-original.tif" download>
              Download original
            </a>
            <ActionButton type="button" variant="ghost" tone="danger">
              Delete
            </ActionButton>
          </>
        }
      />
      <DataSourceRow
        label="Elevation"
        kind="cog"
        usage="1 story"
        delivery="Local file"
        badge={<span>Preparing</span>}
        onOpen={() => {}}
        actions={
          <ActionButton type="button" variant="ghost" tone="danger" disabled>
            Delete
          </ActionButton>
        }
      />
    </Stack>
  ),
};
