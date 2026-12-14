import { useState } from "react";
import { ArtworkRecovery } from "./ArtworkRecovery";
import {
  contentForChapter,
  parseStoryProject,
  projectContent,
  resetPresentation,
  splitContentPassage,
  storyDesignSchema,
  type StoryProject,
  type StoryDesign,
  type PresentationSection,
} from "@earth-stories/story-schema";
import {
  ActionButton,
  FormField,
  InspectorSection,
  SelectInput,
  StatusNotice,
  TextInput,
} from "@earth-stories/ui";
export function StoryPresentationEditor({
  project,
  onChange,
  advancedOnly = false,
}: {
  advancedOnly?: boolean;
  project: StoryProject;
  onChange: (project: StoryProject) => void;
}) {
  const [error, setError] = useState("");
  const [start, setStart] = useState(project.chapters[0]?.id ?? ""),
    [end, setEnd] = useState(project.chapters.at(-1)?.id ?? "");
  const p = project.presentation ?? { version: 1 as const, sections: [] };
  const design = storyDesignSchema.parse(p.design ?? {});
  const commit = (next: StoryProject) => {
    try {
      onChange(parseStoryProject(next));
      setError("");
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "This presentation could not be saved.",
      );
    }
  };
  const style = (values: Partial<StoryDesign>) =>
    commit({
      ...project,
      presentation: { ...p, design: { ...design, ...values } },
    });
  const section = (id: string, values: Partial<PresentationSection>) =>
    commit({
      ...project,
      presentation: {
        ...p,
        sections: p.sections.map((s) =>
          s.id === id ? { ...s, ...values } : s,
        ),
      },
    });
  const create = () => {
    const first = project.chapters.findIndex((c) => c.id === start),
      last = project.chapters.findIndex((c) => c.id === end);
    if (first < 0 || last < first) {
      setError("Choose an end chapter after the start chapter.");
      return;
    }
    const selected = project.chapters.slice(first, last + 1);
    const created: PresentationSection = {
      id: crypto.randomUUID(),
      name: selected[0]!.title || "Shared visual",
      layout: "side-by-side",
      sceneId: null,
      transition: "fade",
      mobileLayout: "stacked",
      steps: selected.map((c, i) => ({
        id: crypto.randomUUID(),
        contentIds: contentForChapter(
          c,
          project.contentBindings?.find((b) => b.chapterId === c.id),
        ).map((b) => b.id),
        sceneProgress: selected.length === 1 ? 1 : i / (selected.length - 1),
        mediaPlacement: "inline",
      })),
    };
    const positions = new Map(projectContent(project).map((c, i) => [c.id, i]));
    const sections = [...p.sections, created].sort(
      (a, b) =>
        positions.get(a.steps[0]!.contentIds[0]!)! -
        positions.get(b.steps[0]!.contentIds[0]!)!,
    );
    commit({ ...project, presentation: { ...p, sections } });
  };
  return (
    <InspectorSection
      title={advancedOnly ? "Experimental presentation" : "Story appearance"}
      description="Your story already has a complete layout. These settings are optional."
    >
      {!advancedOnly && (
        <>
          <FormField label="Typography">
            <SelectInput
              value={design.font}
              onChange={(e) =>
                style({ font: e.target.value as StoryDesign["font"] })
              }
            >
              <option value="serif">Editorial serif</option>
              <option value="system">Simple sans serif</option>
            </SelectInput>
          </FormField>
          <FormField label="Spacing">
            <SelectInput
              value={design.density}
              onChange={(e) =>
                style({ density: e.target.value as StoryDesign["density"] })
              }
            >
              <option value="compact">Compact</option>
              <option value="comfortable">Comfortable</option>
              <option value="spacious">Spacious</option>
            </SelectInput>
          </FormField>
          <FormField label="Page background">
            <SelectInput
              value={design.surface}
              onChange={(e) =>
                style({ surface: e.target.value as StoryDesign["surface"] })
              }
            >
              <option value="plain">Plain</option>
              <option value="paper">Subtle paper texture</option>
            </SelectInput>
          </FormField>
          <FormField label="Text panels">
            <SelectInput
              value={design.panel}
              onChange={(e) =>
                style({ panel: e.target.value as StoryDesign["panel"] })
              }
            >
              <option value="solid">Solid</option>
              <option value="soft">Soft</option>
              <option value="none">No panel</option>
            </SelectInput>
          </FormField>
          <FormField label="Text width">
            <TextInput
              type="number"
              min={35}
              max={80}
              value={design.textWidth}
              onChange={(e) => style({ textWidth: Number(e.target.value) })}
            />
          </FormField>
        </>
      )}
      {advancedOnly ? (
        <div className="chapter-editor-fields">
          <ArtworkRecovery
            project={project}
            target={{ kind: "design", id: "story" }}
            onChange={commit}
          />
          {p.sections.map((s) => (
            <ArtworkRecovery
              key={s.id}
              project={project}
              target={{ kind: "section", id: s.id }}
              onChange={commit}
            />
          ))}
          <p>
            Connect chapters with a shared visual. Your chapter text and data
            stay in their normal editors.
          </p>
          <FormField label="Start chapter">
            <SelectInput
              value={start}
              onChange={(e) => setStart(e.target.value)}
            >
              {project.chapters.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title || "Untitled chapter"}
                </option>
              ))}
            </SelectInput>
          </FormField>
          <FormField label="End chapter">
            <SelectInput value={end} onChange={(e) => setEnd(e.target.value)}>
              {project.chapters.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title || "Untitled chapter"}
                </option>
              ))}
            </SelectInput>
          </FormField>
          <ActionButton
            size="sm"
            type="button"
            variant="surface"
            onClick={create}
          >
            Create shared visual
          </ActionButton>
          {p.sections.map((s) => (
            <fieldset key={s.id}>
              <legend>{s.name}</legend>
              <FormField label="Visual name">
                <TextInput
                  value={s.name}
                  onChange={(e) => section(s.id, { name: e.target.value })}
                />
              </FormField>
              <FormField label="Layout">
                <SelectInput
                  value={s.layout}
                  onChange={(e) =>
                    section(s.id, {
                      layout: e.target.value as PresentationSection["layout"],
                    })
                  }
                >
                  <option value="flow">Normal reading flow</option>
                  <option value="side-by-side">Text beside the visual</option>
                  <option value="overlay">Text over the visual</option>
                </SelectInput>
              </FormField>
              <FormField label="Background artwork">
                <SelectInput
                  value={s.sceneId ?? ""}
                  onChange={(e) =>
                    section(s.id, { sceneId: e.target.value || null })
                  }
                >
                  <option value="">No background artwork</option>
                  {project.artworkScenes.map((scene) => (
                    <option key={scene.id} value={scene.id}>
                      {scene.name}
                    </option>
                  ))}
                </SelectInput>
              </FormField>
              <p>
                Background artwork is shared by these passages. Edit its objects
                in the artwork editor; copy the artwork first for an independent
                version.
              </p>
              <FormField label="Transition">
                <SelectInput
                  value={s.transition}
                  onChange={(e) =>
                    section(s.id, {
                      transition: e.target
                        .value as PresentationSection["transition"],
                    })
                  }
                >
                  <option value="cut">Change at each passage</option>
                  <option value="fade">Smooth progression</option>
                  <option value="reveal">Progressive reveal</option>
                </SelectInput>
              </FormField>
              <FormField label="Phone layout">
                <SelectInput
                  value={s.mobileLayout}
                  onChange={(e) =>
                    section(s.id, {
                      mobileLayout: e.target
                        .value as PresentationSection["mobileLayout"],
                    })
                  }
                >
                  <option value="stacked">Images followed by text</option>
                  <option value="overlay">Text over the visual</option>
                </SelectInput>
              </FormField>
              {s.steps.map((step, i) => (
                <div key={step.id}>
                  <p>
                    Passage {i + 1} ·{" "}
                    {step.contentIds
                      .map(
                        (id) =>
                          project.chapters.find((c) =>
                            contentForChapter(
                              c,
                              project.contentBindings?.find(
                                (b) => b.chapterId === c.id,
                              ),
                            ).some((b) => b.id === id),
                          )?.title,
                      )
                      .filter((name, i, a) => a.indexOf(name) === i)
                      .join(", ")}
                  </p>
                  <FormField label={`Artwork progress for passage ${i + 1}`}>
                    <TextInput
                      type="range"
                      min={0}
                      max={1}
                      step={0.01}
                      value={step.sceneProgress}
                      onChange={(e) =>
                        section(s.id, {
                          steps: s.steps.map((t) =>
                            t.id === step.id
                              ? { ...t, sceneProgress: Number(e.target.value) }
                              : t,
                          ),
                        })
                      }
                    />
                  </FormField>
                  <FormField label={`Media position for passage ${i + 1}`}>
                    <SelectInput
                      value={step.mediaPlacement}
                      onChange={(e) =>
                        section(s.id, {
                          steps: s.steps.map((t) =>
                            t.id === step.id
                              ? {
                                  ...t,
                                  mediaPlacement: e.target.value as
                                    "inline" | "stage",
                                }
                              : t,
                          ),
                        })
                      }
                    >
                      <option value="inline">Alongside the text</option>
                      <option value="stage">In the main visual area</option>
                    </SelectInput>
                  </FormField>
                  {step.contentIds.length > 1 ? (
                    <ActionButton
                      size="sm"
                      type="button"
                      variant="surface"
                      onClick={() =>
                        section(s.id, {
                          steps: s.steps.flatMap((t) =>
                            t.id === step.id
                              ? t.contentIds.map((id, j) => ({
                                  ...t,
                                  id: j ? crypto.randomUUID() : t.id,
                                  contentIds: [id],
                                }))
                              : [t],
                          ),
                        })
                      }
                    >
                      Separate this passage and its media
                    </ActionButton>
                  ) : null}
                </div>
              ))}
              <ActionButton
                size="sm"
                type="button"
                tone="danger"
                variant="ghost"
                onClick={() =>
                  commit({
                    ...project,
                    presentation: {
                      ...p,
                      sections: p.sections.filter((other) => other.id !== s.id),
                    },
                  })
                }
              >
                Remove shared visual
              </ActionButton>
            </fieldset>
          ))}
          <details>
            <summary>Split text into shorter passages</summary>
            {projectContent(project)
              .filter((b) => b.kind === "text" && b.markdown.includes("\n\n"))
              .map((b) =>
                b.kind === "text" ? (
                  <ActionButton
                    size="sm"
                    type="button"
                    key={b.id}
                    variant="surface"
                    onClick={() =>
                      commit(
                        splitContentPassage(
                          project,
                          b.id,
                          b.markdown.indexOf("\n\n") + 2,
                          crypto.randomUUID(),
                        ),
                      )
                    }
                  >
                    Split after “{b.markdown.split("\n")[0]!.slice(0, 60)}”
                  </ActionButton>
                ) : null,
              )}
          </details>
          <ActionButton
            size="sm"
            type="button"
            variant="ghost"
            disabled={!project.presentation}
            onClick={() => {
              onChange(resetPresentation(project));
              setError("");
            }}
          >
            Use simple layout
          </ActionButton>
        </div>
      ) : null}
      {error ? <StatusNotice tone="danger">{error}</StatusNotice> : null}
    </InspectorSection>
  );
}
