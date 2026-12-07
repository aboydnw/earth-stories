import {
  listArtworkPlacements,
  artworkTargetKey,
  resolveArtworkScene,
  type StoryProject,
  type ArtworkScope,
} from "@earth-stories/story-schema";
import { FormField, SelectInput } from "@earth-stories/ui";
import { ArtworkThumbnail } from "./ArtworkThumbnail";
export function ArtworkScopeFields({
  project,
  value,
  focused,
  onChange,
}: {
  project: StoryProject;
  value: ArtworkScope;
  focused: boolean;
  onChange: (value: ArtworkScope) => void;
}) {
  const placements = listArtworkPlacements(project);
  return (
    <section aria-label="Artwork scope">
      <FormField label="Artwork action">
        <SelectInput
          value={value.mode}
          onChange={(event) =>
            onChange({
              ...value,
              mode: event.target.value as ArtworkScope["mode"],
              replacementTargets: [],
            })
          }
        >
          <option value="add">Add artwork</option>
          <option value="replace" disabled={!placements.length}>
            Replace selected artwork
          </option>
        </SelectInput>
      </FormField>
      <p>
        {value.mode === "replace"
          ? "Only the selected placements may be replaced. Other uses of shared scenes stay unchanged. You will review each change before applying it."
          : "Keep existing artwork and add purposeful visual moments. Adding a scene around an existing illustration keeps both visible."}
      </p>
      {value.mode === "replace" ? (
        <fieldset>
          <legend>Artwork to replace</legend>
          {placements.map((p) => (
            <label
              key={artworkTargetKey(p.target)}
              data-artwork-target={artworkTargetKey(p.target)}
              className="artwork-scope-choice"
            >
              <input
                type="checkbox"
                checked={value.replacementTargets.some(
                  (t) => artworkTargetKey(t) === artworkTargetKey(p.target),
                )}
                onChange={(event) => {
                  const targets = event.target.checked
                    ? [...value.replacementTargets, p.target]
                    : value.replacementTargets.filter(
                        (t) =>
                          artworkTargetKey(t) !== artworkTargetKey(p.target),
                      );
                  const chapters = focused
                    ? [
                        ...new Set(
                          placements
                            .filter((p) =>
                              targets.some(
                                (t) =>
                                  artworkTargetKey(t) ===
                                  artworkTargetKey(p.target),
                              ),
                            )
                            .flatMap((p) => p.chapterIds),
                        ),
                      ]
                    : project.chapters.map((c) => c.id);
                  onChange({
                    ...value,
                    replacementTargets: targets,
                    chapterIds: chapters,
                  });
                }}
              />
              {p.sceneId ? resolveArtworkScene(project, p.target).name : p.alt}{" "}
              ·{" "}
              {p.chapterIds
                .map((id) => project.chapters.find((c) => c.id === id)?.title)
                .join(", ")}
              {p.sceneId ? (
                <ArtworkThumbnail project={project} sceneId={p.sceneId} />
              ) : null}
            </label>
          ))}
        </fieldset>
      ) : focused ? (
        <fieldset>
          <legend>Chapters to consider</legend>
          {project.chapters.map((c) => (
            <label key={c.id} className="artwork-scope-choice">
              <input
                type="checkbox"
                checked={value.chapterIds.includes(c.id)}
                onChange={(event) =>
                  onChange({
                    ...value,
                    chapterIds: event.target.checked
                      ? [...value.chapterIds, c.id]
                      : value.chapterIds.filter((id) => id !== c.id),
                  })
                }
              />
              {c.title}
            </label>
          ))}
        </fieldset>
      ) : null}
    </section>
  );
}
