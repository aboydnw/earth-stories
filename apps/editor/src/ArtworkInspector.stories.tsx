import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import {
  applyArtworkEdit,
  copyArtworkHere,
  reuseArtworkScene,
  type EditResult,
} from "@earth-stories/story-schema";
import { makeArtworkProject } from "../../../packages/story-schema/src/test-fixtures/artwork.js";
import { repairArtworkSelection } from "./artworkSelection";
import { ArtworkInspector } from "./ArtworkInspector";
import "./editor.css";
const meta = { title: "Editor/Artwork" } satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;
function Example({
  state = "default",
}: {
  state?: "default" | "hidden" | "shared" | "missing" | "empty" | "error";
}) {
  const [project, setProject] = useState(() => {
    const p = makeArtworkProject();
    const scene = p.artworkScenes[1]!;
    if (state === "hidden") {
      scene.layers[0]!.hidden = true;
      scene.layers[0]!.locked = true;
      scene.layers.push({
        ...scene.layers[0]!,
        id: "second",
        name: "Foreground",
        hidden: false,
      });
      scene.groups = [
        {
          id: "group",
          name: "Supplied layers",
          layerIds: scene.layers.map((l) => l.id),
        },
      ];
    }
    if (state === "shared" && p.chapters[0]!.type === "illustrated")
      p.chapters[0]!.sceneId = scene.id;
    if (state === "missing") p.sources = [];
    return p;
  });
  const [selected, setSelected] = useState(() => {
    const s = repairArtworkSelection(project, "opening", null)!;
    return { ...s, layerIds: state === "empty" ? [] : ["original-image"] };
  });
  const selection = repairArtworkSelection(project, "opening", selected)!;
  const [shared, setShared] = useState(false),
    [error, setError] = useState<string | null>(
      state === "error"
        ? "The requested position is outside the scene bounds. Your artwork was preserved."
        : null,
    );
  const apply = (r: EditResult) => {
    if (r.ok) {
      setProject(r.project);
      setError(null);
    } else setError(r.message);
  };
  return (
    <div style={{ maxWidth: 390 }}>
      <ArtworkInspector
        project={project}
        chapterId="opening"
        selection={selection}
        onSelect={setSelected}
        shared={shared}
        onSharedChange={setShared}
        error={error}
        onEdit={(edit) =>
          apply(applyArtworkEdit(project, selection.target, edit, shared))
        }
        onCopyHere={() =>
          apply(copyArtworkHere(project, selection.target, crypto.randomUUID()))
        }
        onReuse={(id) =>
          apply(reuseArtworkScene(project, selection.target, id))
        }
      />
    </div>
  );
}
export const NamedObjects: Story = { render: () => <Example /> };
export const HiddenLockedGroup: Story = {
  render: () => <Example state="hidden" />,
};
export const SharedScene: Story = { render: () => <Example state="shared" /> };
export const MissingSource: Story = {
  render: () => <Example state="missing" />,
};
export const EmptySelection: Story = {
  render: () => <Example state="empty" />,
};
export const ValidationError: Story = {
  render: () => <Example state="error" />,
};
export const Narrow: Story = {
  globals: { viewport: { value: "mobile1" } },
  render: () => <Example />,
};
export const ManualMotionPreview: Story = { render: () => <Example /> };
