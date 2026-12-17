import type { Meta, StoryObj } from "@storybook/react-vite";
import { CloudArrowDown, Database, MapTrifold } from "@phosphor-icons/react";
import { DataSourceRow, OverflowMenu, WorkspaceRow } from "@earth-stories/ui";
import {
  defaultSourceProvenance,
  type ProjectChapter,
  type ProjectSource,
  type SourceProvenance,
} from "@earth-stories/story-schema";
import type { AuthoringReadiness } from "@earth-stories/publisher/readiness";
import { useState } from "react";
import { PublishButton } from "./PublishButton";
import { SourceProvenanceFields } from "./SourceProvenanceFields";
import { WorkflowStatusMenu } from "./WorkflowStatusMenu";
import "./editor.css";
import { ChapterInspector } from "./ChapterInspector";
import { ChapterRail } from "./ChapterRail";
import { EditorShell } from "./EditorShell";

const meta = { title: "Patterns/Editor collections" } satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

export const WorkspaceRows: Story = {
  render: () => (
    <div className="project-list" style={{ maxWidth: 940 }}>
      <WorkspaceRow
        title="Lower Mekong floodplain"
        description="A long project description wraps without displacing its chapter count or actions."
        meta="7 chapters · Updated Dec 17, 2026"
        badge={<mark className="project-list__tag">Example</mark>}
        onOpen={() => undefined}
        actions={
          <OverflowMenu
            label="More options for Lower Mekong floodplain"
            actions={[
              { label: "Rename", onSelect: () => undefined },
              { label: "Show project folder", onSelect: () => undefined },
              {
                label: "Remove story…",
                danger: true,
                onSelect: () => undefined,
              },
            ]}
          />
        }
      />
      <WorkspaceRow
        title="Project needs repair"
        description="A referenced project file is missing."
        meta="Unavailable"
        actions={
          <OverflowMenu
            label="More options for Project needs repair"
            actions={[
              { label: "Rename", disabled: true },
              { label: "Show project folder", onSelect: () => undefined },
              {
                label: "Remove story…",
                danger: true,
                onSelect: () => undefined,
              },
            ]}
          />
        }
        disabled
        onOpen={() => undefined}
      />
      <WorkspaceRow
        title="An editable bundled example"
        description="Create a local copy to begin editing."
        meta="Map + prose · Available offline"
        openLabel="Use example"
        onOpen={() => undefined}
      />
    </div>
  ),
};

export const DataSources: Story = {
  render: () => (
    <div className="data-list" style={{ maxWidth: 940 }}>
      <DataSourceRow
        label="Flood depth scenario 2042"
        kind="cog"
        leading={<MapTrifold />}
        delivery={
          <>
            <CloudArrowDown />
            connected
          </>
        }
        usage="used in 3 chapters"
        onOpen={() => undefined}
      />
      <DataSourceRow
        label="Survey sites"
        kind="geojson"
        leading={<Database />}
        delivery={
          <>
            <Database />
            on this computer
          </>
        }
        usage="not used in a chapter"
        onOpen={() => undefined}
      />
    </div>
  ),
};

const guidanceReadiness: AuthoringReadiness = {
  manifest: {} as AuthoringReadiness["manifest"] & object,
  findings: [
    {
      id: "attribution",
      area: "publish",
      severity: "warning",
      message: "Review source attribution.",
    },
  ],
  stages: {
    story: "complete",
    chapters: "complete",
    data: "optional",
    preview: "current",
    publish: "current",
    sharing: "current",
  },
};

export const PublicationAction: Story = {
  render: () => (
    <div style={{ padding: 24 }}>
      <PublishButton onPublish={() => undefined} />
    </div>
  ),
};

export const CompactWorkflowStatus: Story = {
  render: () => (
    <div
      style={{
        minHeight: 520,
        display: "flex",
        justifyContent: "flex-end",
        alignItems: "flex-start",
        padding: 24,
      }}
    >
      <WorkflowStatusMenu
        stages={[
          { id: "story", label: "Story", state: "complete" },
          { id: "chapters", label: "Chapters", state: "complete" },
          { id: "data", label: "Data", state: "complete" },
          { id: "preview", label: "Preview", state: "complete" },
          {
            id: "publish",
            label: "Publish",
            state: "current",
            description: "Needs review",
          },
        ]}
        guidance={{
          id: "narrative",
          label: "Review warnings",
          message: "One chapter has no narrative.",
          destination: "publish",
          tone: "warning",
        }}
        errors={0}
        warnings={1}
        onStageSelect={() => undefined}
        onGuidance={() => undefined}
      />
    </div>
  ),
};

function ProvenanceFormExample() {
  const [value, setValue] = useState<SourceProvenance>({
    ...defaultSourceProvenance,
    publisher: "River Observatory",
    transformations: [
      "Removed duplicate observations",
      "Reprojected to EPSG:4326",
    ],
  });
  return (
    <div style={{ maxWidth: 760, padding: 24 }}>
      <SourceProvenanceFields value={value} onChange={setValue} />
    </div>
  );
}

export const ProvenanceForm: Story = {
  render: () => <ProvenanceFormExample />,
};

const mapSource: ProjectSource = {
  id: "floodplain",
  kind: "local-geojson",
  label: "Floodplain extent",
  path: "data/floodplain.geojson",
  attribution: "River Observatory",
  sizeBytes: 42_000,
  delivery: "included",
  provenance: defaultSourceProvenance,
};

const editorChapters: ProjectChapter[] = [
  {
    id: "intro",
    type: "prose",
    title: "Why the floodplain matters",
    narrative: "Seasonal water connects farms, wetlands, and settlements.",
  },
  {
    id: "extent",
    type: "map",
    title: "A changing edge with an intentionally long chapter title",
    narrative: "Move the map to compose the view readers should see.",
    sourceId: "floodplain",
    overlaySourceIds: [],
    camera: {
      center: [104.92, 12.48],
      zoom: 7.2,
      bearing: 4,
      pitch: 28,
    },
  },
];

export const MapChapterInspector: Story = {
  render: () => (
    <div style={{ width: 420, minHeight: 900, background: "var(--es-bg)" }}>
      <ChapterInspector
        chapter={editorChapters[1]!}
        sources={[mapSource]}
        sourceUsage={{ floodplain: 2 }}
        currentCamera={
          editorChapters[1] && "camera" in editorChapters[1]
            ? editorChapters[1].camera
            : null
        }
        onUpdateChapter={() => undefined}
        onEditSource={() => undefined}
        onAddData={() => undefined}
      />
    </div>
  ),
};

export const ResponsiveChapterShell: Story = {
  render: () => (
    <div style={{ height: 760 }}>
      <EditorShell
        region="edit"
        onRegionChange={() => undefined}
        chapters={
          <ChapterRail
            projectTitle="Lower Mekong floodplain"
            chapters={editorChapters}
            activeChapterId="extent"
            mode="chapter"
            readiness={{
              intro: { tone: "ready", label: "Ready" },
              extent: { tone: "warning", label: "Add reader text" },
            }}
            onStory={() => undefined}
            onSelectChapter={() => undefined}
            onRequestRegion={() => undefined}
            onMove={() => undefined}
            onDuplicate={() => undefined}
            onDelete={() => undefined}
            addChapter={<button type="button">Add chapter</button>}
          />
        }
        canvas={
          <div className="chapter-canvas__state">
            Interactive chapter canvas
          </div>
        }
        inspector={
          <ChapterInspector
            chapter={editorChapters[1]!}
            sources={[mapSource]}
            sourceUsage={{ floodplain: 2 }}
            currentCamera={null}
            onUpdateChapter={() => undefined}
            onEditSource={() => undefined}
            onAddData={() => undefined}
          />
        }
      />
    </div>
  ),
};
