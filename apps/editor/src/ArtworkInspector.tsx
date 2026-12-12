import { ArtworkRecovery } from "./ArtworkRecovery";
import { ArtworkThumbnail } from "./ArtworkThumbnail";
import { useEffect, useState, useRef } from "react";
import {
  artworkLayerSchema,
  listArtworkPlacements,
  resolveArtworkScene,
  type ArtworkLayer,
  type LayerMotion,
  type SceneEdit,
  type StoryProject,
} from "@earth-stories/story-schema";
import {
  ActionButton,
  FormField,
  InspectorSection,
  SelectInput,
  StatusNotice,
  TextInput,
  TextArea,
} from "@earth-stories/ui";
import {
  artworkProgressRange,
  type ArtworkSelection,
} from "./artworkSelection";

/** Preserve an invalid input locally so validation never silently resets the form. */
function DraftInput({
  value,
  onValue,
  number = false,
  ...props
}: {
  value: string | number;
  onValue: (value: string) => void;
  number?: boolean;
  disabled?: boolean;
  min?: number;
  max?: number;
  step?: number;
}) {
  const [draft, setDraft] = useState(String(value));
  useEffect(() => setDraft(String(value)), [value]);
  return (
    <TextInput
      {...props}
      type={number ? "number" : "text"}
      value={draft}
      onChange={(event) => {
        setDraft(event.target.value);
        onValue(event.target.value);
      }}
    />
  );
}
export function ArtworkInspector({
  project,
  selection,
  chapterId,
  onSelect,
  onEdit,
  onCopyHere,
  onReuse,
  error,
  shared,
  onSharedChange,
  onRecovery,
}: {
  project: StoryProject;
  selection: ArtworkSelection;
  chapterId?: string;
  onSelect: (selection: ArtworkSelection) => void;
  onEdit: (edit: SceneEdit, gestureId?: string) => void;
  onCopyHere: () => void;
  onReuse: (sceneId: string) => void;
  error: string | null;
  shared: boolean;
  onSharedChange: (value: boolean) => void;
  onRecovery?: (project: StoryProject) => void;
}) {
  const scene = resolveArtworkScene(project, selection.target);
  const placements = listArtworkPlacements(project).filter((p) => p.sceneId);
  const related = placements.filter(
    (p) => !chapterId || p.chapterIds.includes(chapterId),
  );
  const uses = placements.filter((p) => p.sceneId === scene.id);
  const layers = scene.layers.filter((l) => selection.layerIds.includes(l.id));
  const layer = layers.length === 1 ? layers[0] : undefined;
  const locked = layers.some((l) => l.locked),
    needsChoice = uses.length > 1 && !shared;
  const [preset, setPreset] = useState<LayerMotion>("still");
  const [groupName, setGroupName] = useState("Group");
  const [reuse, setReuse] = useState("");
  const [start, end] = artworkProgressRange(
    project,
    selection.target,
    chapterId,
  );
  const gesture = useRef<string | undefined>(undefined);
  const edit = (value: SceneEdit) => onEdit(value, gesture.current);
  const select = (ids: string[]) => onSelect({ ...selection, layerIds: ids });
  const setLayer = (next: ArtworkLayer) =>
    edit({ kind: "set-layer", layer: next });
  const images = project.sources.filter((s) => s.kind === "image");
  const add = (kind: "path" | "text" | "image") => {
    const common = {
      id: crypto.randomUUID(),
      name: kind === "path" ? "Shape" : kind === "text" ? "Label" : "Image",
      origin: { kind: "authored" },
      x: 0.1,
      y: 0.1,
      width: 0.4,
      height: 0.4,
    };
    const value =
      kind === "path"
        ? { ...common, kind, pathData: "M 0 0 L 1 0 L 1 1 L 0 1 Z" }
        : kind === "text"
          ? { ...common, kind, text: "Label", height: 0.1 }
          : {
              ...common,
              kind,
              sourceId: images[0]?.id,
              alt: images[0]?.label ?? "",
            };
    const layer = artworkLayerSchema.parse(value);
    edit({ kind: "add-layer", layer });
    select([layer.id]);
  };
  return (
    <InspectorSection title="Artwork">
      {onRecovery ? (
        <ArtworkRecovery
          project={project}
          target={selection.target}
          chapterId={chapterId}
          onChange={onRecovery}
        />
      ) : null}
      <FormField label="Artwork in this chapter">
        <SelectInput
          value={JSON.stringify(selection.target)}
          onChange={(event) => {
            const p = related.find(
              (p) => JSON.stringify(p.target) === event.target.value,
            );
            if (!p) return;
            const next = resolveArtworkScene(project, p.target),
              [a, b] = artworkProgressRange(project, p.target, chapterId);
            onSharedChange(false);
            onSelect({
              target: p.target,
              sceneId: next.id,
              layerIds: [],
              progress: Math.max(a, Math.min(b, next.staticProgress)),
            });
          }}
        >
          {related.map((p) => (
            <option
              key={JSON.stringify(p.target)}
              value={JSON.stringify(p.target)}
            >
              {resolveArtworkScene(project, p.target).name} ·{" "}
              {p.target.kind === "section"
                ? "Shared presentation"
                : p.target.kind === "sequence"
                  ? "Continuous scene"
                  : p.target.kind === "accent"
                    ? "Companion artwork"
                    : "Chapter illustration"}
            </option>
          ))}
        </SelectInput>
      </FormField>
      <FormField label="Scene name">
        <DraftInput
          value={scene.name}
          disabled={needsChoice}
          onValue={(name) => edit({ kind: "rename-scene", name })}
        />
      </FormField>
      <p>
        {scene.origin.kind === "unknown"
          ? "Origin not recorded"
          : scene.origin.kind === "supplied"
            ? "Supplied artwork"
            : scene.origin.kind === "generated"
              ? "Generated artwork"
              : "Authored artwork"}
      </p>
      {uses.length > 1 ? (
        <StatusNotice>
          Used in{" "}
          {uses
            .map((p) =>
              p.chapterIds
                .map(
                  (id) =>
                    project.chapters.find((c) => c.id === id)?.title ?? id,
                )
                .join(", "),
            )
            .join("; ")}
          . Changes to this shared scene affect every use.
          <ActionButton
            size="sm"
            type="button"
            variant="surface"
            aria-pressed={shared}
            onClick={() => onSharedChange(!shared)}
          >
            {shared ? "Stop shared editing" : "Edit shared scene"}
          </ActionButton>
        </StatusNotice>
      ) : null}
      <ActionButton
        size="sm"
        type="button"
        variant="surface"
        onClick={onCopyHere}
      >
        Make a copy here
      </ActionButton>
      {error ? <StatusNotice tone="danger">{error}</StatusNotice> : null}
      <div role="group" aria-label="Artwork objects">
        {scene.groups.map((group) => (
          <div key={group.id}>
            <ActionButton
              size="sm"
              type="button"
              variant="surface"
              aria-label={`Select group ${group.name}`}
              aria-pressed={group.layerIds.every((id) =>
                selection.layerIds.includes(id),
              )}
              onClick={() => select(group.layerIds)}
            >
              {group.name} · {group.layerIds.length} objects
            </ActionButton>
          </div>
        ))}
        {scene.layers.map((object) => (
          <div key={object.id}>
            <ActionButton
              size="sm"
              type="button"
              variant="surface"
              aria-label={`Select ${object.name}`}
              aria-pressed={selection.layerIds.includes(object.id)}
              onClick={(event) =>
                select(
                  event.shiftKey || event.ctrlKey || event.metaKey
                    ? selection.layerIds.includes(object.id)
                      ? selection.layerIds.filter((id) => id !== object.id)
                      : [...selection.layerIds, object.id]
                    : [object.id],
                )
              }
              onKeyDown={(event) => {
                const delta = event.shiftKey ? 0.05 : 0.01;
                const arrows: Record<string, [number, number]> = {
                  ArrowLeft: [-delta, 0],
                  ArrowRight: [delta, 0],
                  ArrowUp: [0, -delta],
                  ArrowDown: [0, delta],
                };
                const move = arrows[event.key];
                if (!move) return;
                event.preventDefault();
                const layerIds = selection.layerIds.includes(object.id)
                  ? selection.layerIds
                  : [object.id];
                select(layerIds);
                edit({ kind: "translate", layerIds, dx: move[0], dy: move[1] });
              }}
            >
              {object.name}
            </ActionButton>
            {object.hidden ? <span>Hidden</span> : null}{" "}
            {object.locked ? <span>Locked</span> : null}
          </div>
        ))}
      </div>
      {!layers.length ? (
        <p>
          Select an object in the artwork or the list to edit it. Shift-click
          selects several objects.
        </p>
      ) : (
        <>
          <p>
            {layers.length === 1
              ? layers[0]!.name
              : `${layers.length} selected objects`}
          </p>
          {layer ? (
            <FormField label="Object name">
              <DraftInput
                value={layer.name}
                disabled={needsChoice}
                onValue={(name) =>
                  edit({ kind: "rename-layer", layerId: layer.id, name })
                }
              />
            </FormField>
          ) : null}
          <ActionButton
            size="sm"
            type="button"
            variant="ghost"
            disabled={needsChoice}
            onClick={() =>
              edit({
                kind: "set-hidden",
                layerIds: selection.layerIds,
                value: !layers.every((l) => l.hidden),
              })
            }
          >
            {layers.every((l) => l.hidden)
              ? "Show selected objects"
              : "Hide selected objects"}
          </ActionButton>
          <ActionButton
            size="sm"
            type="button"
            variant="ghost"
            disabled={needsChoice}
            onClick={() =>
              edit({
                kind: "set-locked",
                layerIds: selection.layerIds,
                value: !layers.every((l) => l.locked),
              })
            }
          >
            {layers.every((l) => l.locked)
              ? "Unlock selected objects"
              : "Lock selected objects"}
          </ActionButton>
          {locked ? (
            <p>
              Unlock selected objects to change their position, size, order or
              motion.
            </p>
          ) : null}
          <fieldset disabled={locked || needsChoice}>
            <legend>Object appearance</legend>
            {(
              [
                ["x", "Horizontal position"],
                ["y", "Vertical position"],
              ] as const
            ).map(([axis, label]) => (
              <FormField key={axis} label={label}>
                <DraftInput
                  number
                  value={Math.min(...layers.map((l) => l[axis]))}
                  min={-4}
                  max={4}
                  step={0.01}
                  disabled={locked || needsChoice}
                  onValue={(value) => {
                    if (value.trim() && Number.isFinite(Number(value))) {
                      const delta =
                        Number(value) - Math.min(...layers.map((l) => l[axis]));
                      edit({
                        kind: "translate",
                        layerIds: selection.layerIds,
                        dx: axis === "x" ? delta : 0,
                        dy: axis === "y" ? delta : 0,
                      });
                    }
                  }}
                />
              </FormField>
            ))}
            <FormField label={layer ? "Width" : "Group width"}>
              <DraftInput
                number
                min={0.001}
                max={4}
                step={0.01}
                value={
                  Math.max(...layers.map((l) => l.x + l.width)) -
                  Math.min(...layers.map((l) => l.x))
                }
                onValue={(value) => {
                  const width =
                    Math.max(...layers.map((l) => l.x + l.width)) -
                    Math.min(...layers.map((l) => l.x));
                  if (value.trim())
                    edit({
                      kind: "resize",
                      layerIds: selection.layerIds,
                      factor: Number(value) / width,
                    });
                }}
              />
            </FormField>
            <FormField label={layer ? "Opacity" : "Opacity for each object"}>
              <TextInput
                type="range"
                min={0}
                max={1}
                step={0.01}
                value={layers[0]!.opacity}
                onFocus={() => {
                  gesture.current = crypto.randomUUID();
                }}
                onBlur={() => {
                  gesture.current = undefined;
                }}
                onPointerDown={() => {
                  gesture.current = crypto.randomUUID();
                }}
                onPointerUp={() => {
                  gesture.current = undefined;
                }}
                onChange={(e) =>
                  edit({
                    kind: "opacity",
                    layerIds: selection.layerIds,
                    value: Number(e.target.value),
                  })
                }
              />
            </FormField>
            {layer ? (
              <>
                <FormField label="Visible from (0–1)">
                  <DraftInput
                    number
                    min={0}
                    max={1}
                    step={0.01}
                    value={layer.visibleRange?.start ?? 0}
                    onValue={(v) =>
                      setLayer({
                        ...layer,
                        visibleRange: {
                          start: Number(v),
                          end: layer.visibleRange?.end ?? 1,
                        },
                      })
                    }
                  />
                </FormField>
                <FormField label="Visible until (0–1)">
                  <DraftInput
                    number
                    min={0}
                    max={1}
                    step={0.01}
                    value={layer.visibleRange?.end ?? 1}
                    onValue={(v) =>
                      setLayer({
                        ...layer,
                        visibleRange: {
                          start: layer.visibleRange?.start ?? 0,
                          end: Number(v),
                        },
                      })
                    }
                  />
                </FormField>
                <FormField label="Vector mask (optional)">
                  <DraftInput
                    value={layer.maskPath ?? ""}
                    onValue={(v) => {
                      const next = { ...layer };
                      if (v.trim()) next.maskPath = v;
                      else delete next.maskPath;
                      setLayer(next);
                    }}
                  />
                </FormField>
              </>
            ) : null}
            {layer?.kind === "text" ? (
              <FormField label="Label text">
                <TextArea
                  value={layer.text}
                  onChange={(e) => setLayer({ ...layer, text: e.target.value })}
                />
              </FormField>
            ) : null}
            {layer?.kind === "image" ? (
              <>
                <FormField label="Image description">
                  <TextArea
                    value={layer.alt}
                    onChange={(e) =>
                      setLayer({ ...layer, alt: e.target.value })
                    }
                  />
                </FormField>
                <FormField label="Image source">
                  <SelectInput
                    value={layer.sourceId}
                    onChange={(e) =>
                      setLayer({ ...layer, sourceId: e.target.value })
                    }
                  >
                    {images.map((source) => (
                      <option value={source.id} key={source.id}>
                        {source.label}
                      </option>
                    ))}
                  </SelectInput>
                </FormField>
                {!images.some((s) => s.id === layer.sourceId) ? (
                  <StatusNotice tone="warning">
                    The image source is missing. Choose an image from this
                    story.
                  </StatusNotice>
                ) : null}
              </>
            ) : null}
            <ActionButton
              size="sm"
              type="button"
              variant="ghost"
              onClick={() =>
                edit({
                  kind: "reorder",
                  layerIds: selection.layerIds,
                  direction: "forward",
                })
              }
            >
              Bring forward
            </ActionButton>
            <ActionButton
              size="sm"
              type="button"
              variant="ghost"
              onClick={() =>
                edit({
                  kind: "reorder",
                  layerIds: selection.layerIds,
                  direction: "backward",
                })
              }
            >
              Send backward
            </ActionButton>
            <FormField label="New motion">
              <SelectInput
                value={preset}
                onChange={(e) => setPreset(e.target.value as LayerMotion)}
              >
                <option value="still">Still</option>
                <option value="rise">Rise</option>
                <option value="left">Drift left</option>
                <option value="right">Drift right</option>
                <option value="closer">Move closer</option>
              </SelectInput>
            </FormField>
            <p>
              Replacing motion removes the selected objects’ current animation.
            </p>
            <ActionButton
              size="sm"
              type="button"
              variant="surface"
              onClick={() =>
                edit({
                  kind: "replace-motion",
                  layerIds: selection.layerIds,
                  preset,
                })
              }
            >
              Replace motion
            </ActionButton>
            {layer ? (
              <ActionButton
                size="sm"
                type="button"
                variant="surface"
                onClick={() =>
                  edit({
                    kind: "duplicate-layer",
                    layerId: layer.id,
                    newLayerId: crypto.randomUUID(),
                  })
                }
              >
                Duplicate object
              </ActionButton>
            ) : null}
            {layers.length > 1 ? (
              <>
                <FormField label="Group name">
                  <TextInput
                    value={groupName}
                    onChange={(e) => setGroupName(e.target.value)}
                  />
                </FormField>
                <ActionButton
                  size="sm"
                  type="button"
                  variant="surface"
                  onClick={() =>
                    edit({
                      kind: "group",
                      id: crypto.randomUUID(),
                      name: groupName,
                      layerIds: selection.layerIds,
                    })
                  }
                >
                  Group selected objects
                </ActionButton>
              </>
            ) : null}
            {scene.groups
              .filter((g) =>
                g.layerIds.every((id) => selection.layerIds.includes(id)),
              )
              .map((g) => (
                <ActionButton
                  size="sm"
                  type="button"
                  variant="ghost"
                  key={g.id}
                  onClick={() => edit({ kind: "ungroup", groupId: g.id })}
                >
                  Ungroup {g.name}
                </ActionButton>
              ))}
            <ActionButton
              size="sm"
              type="button"
              tone="danger"
              variant="ghost"
              disabled={layers.length === scene.layers.length}
              onClick={() =>
                edit({ kind: "remove", layerIds: selection.layerIds })
              }
            >
              Remove selected objects
            </ActionButton>
          </fieldset>
        </>
      )}
      <div>
        <ActionButton
          size="sm"
          type="button"
          variant="surface"
          disabled={needsChoice}
          onClick={() => add("text")}
        >
          Add label
        </ActionButton>
        <ActionButton
          size="sm"
          type="button"
          variant="surface"
          disabled={needsChoice}
          onClick={() => add("path")}
        >
          Add shape
        </ActionButton>
        <ActionButton
          size="sm"
          type="button"
          variant="surface"
          disabled={needsChoice || !images.length}
          onClick={() => add("image")}
        >
          Add image
        </ActionButton>
        {!images.length ? (
          <p>Add an image to Story data to use it here.</p>
        ) : null}
      </div>
      <FormField label="Preview motion">
        <TextInput
          type="range"
          min={start}
          max={end}
          step={0.001}
          value={selection.progress}
          onChange={(e) =>
            onSelect({ ...selection, progress: Number(e.target.value) })
          }
        />
      </FormField>
      <p>
        Preview only · {Math.round(selection.progress * 100)}% ·{" "}
        {chapterId
          ? project.chapters.find((c) => c.id === chapterId)?.title
          : "Whole scene"}
      </p>
      <ActionButton
        size="sm"
        type="button"
        variant="ghost"
        onClick={() => onSelect({ ...selection, progress: start })}
      >
        Beginning
      </ActionButton>
      <ActionButton
        size="sm"
        type="button"
        variant="ghost"
        onClick={() => onSelect({ ...selection, progress: end })}
      >
        End
      </ActionButton>
      <details>
        <summary>Scene settings</summary>
        {(
          [
            ["motionStrength", "Motion strength", 0, 1, 0.05],
            ["staticProgress", "Still frame", 0, 1, 0.01],
            ["scrollLength", "Scroll length", 0.5, 5, 0.25],
          ] as const
        ).map(([key, label, min, max, step]) => (
          <FormField key={key} label={label}>
            <DraftInput
              number
              value={scene[key]}
              min={min}
              max={max}
              step={step}
              disabled={needsChoice || scene.layers.some((l) => l.locked)}
              onValue={(value) => {
                if (value.trim())
                  edit({ kind: "set-scene", values: { [key]: Number(value) } });
              }}
            />
          </FormField>
        ))}
      </details>
      <details>
        <summary>Use existing scene</summary>
        <p>
          This shares the selected scene. Later shared edits affect every use.
        </p>
        <FormField label="Existing scene">
          <SelectInput value={reuse} onChange={(e) => setReuse(e.target.value)}>
            <option value="">Choose artwork</option>
            {project.artworkScenes
              .filter((s) => s.id !== scene.id)
              .map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
          </SelectInput>
        </FormField>
        {reuse ? <ArtworkThumbnail project={project} sceneId={reuse} /> : null}
        <ActionButton
          size="sm"
          type="button"
          variant="surface"
          disabled={!reuse}
          onClick={() => {
            onReuse(reuse);
            onSharedChange(false);
            setReuse("");
          }}
        >
          Use selected scene here
        </ActionButton>
      </details>
    </InspectorSection>
  );
}
