import { useRef, useState } from "react";
import {
  parseStoryProject,
  type StoryProject,
  type EditResult,
} from "@earth-stories/story-schema";

type Collection =
  "artworkScenes" | "visualSequences" | "visualAccents" | "chapters";
type Value = { id: string } & Record<string, unknown>;
type Entry = { collection: Collection; id: string; value: Value };
type Patch = Omit<Entry, "value"> & { before?: Value; after?: Value };
type Change = { projectId: string; patches: Patch[]; gestureId?: string };
const equal = (a: unknown, b: unknown) =>
  JSON.stringify(a) === JSON.stringify(b);
const key = (collection: Collection, id: string) =>
  JSON.stringify([collection, id]);
function snapshot(project: StoryProject): Map<string, Entry> {
  const entries: Entry[] = [];
  for (const collection of [
    "artworkScenes",
    "visualSequences",
    "visualAccents",
  ] as const)
    for (const value of project[collection] ?? [])
      entries.push({ collection, id: value.id, value });
  for (const c of project.chapters) {
    if (c.type === "illustrated")
      entries.push({
        collection: "chapters",
        id: c.id,
        value: {
          id: c.id,
          type: c.type,
          sceneId: c.sceneId,
          alt: c.alt,
          caption: c.caption,
        },
      });
  }
  return new Map(entries.map((e) => [key(e.collection, e.id), e]));
}
function patches(before: StoryProject, after: StoryProject): Patch[] {
  const a = snapshot(before),
    b = snapshot(after);
  return [...new Set([...a.keys(), ...b.keys()])].flatMap((k) => {
    const first = a.get(k),
      last = b.get(k);
    if (equal(first?.value, last?.value)) return [];
    const entry = last ?? first!;
    return [
      {
        collection: entry.collection,
        id: entry.id,
        before: structuredClone(first?.value),
        after: structuredClone(last?.value),
      },
    ];
  });
}
/** Session history stores only affected artwork values, never a whole-story rollback. */
export class ArtworkHistory {
  private past: Change[] = [];
  private future: Change[] = [];
  get canUndo() {
    return this.past.length > 0;
  }
  get canRedo() {
    return this.future.length > 0;
  }
  reset() {
    this.past = [];
    this.future = [];
  }
  commit(before: StoryProject, after: StoryProject, gestureId?: string) {
    if (before.id !== after.id) {
      this.reset();
      return;
    }
    const changes = patches(before, after);
    if (!changes.length) return;
    const previous = this.past.at(-1);
    if (
      gestureId &&
      previous?.gestureId === gestureId &&
      previous.projectId === before.id
    ) {
      const merged = new Map(
        previous.patches.map((p) => [key(p.collection, p.id), p]),
      );
      for (const patch of changes) {
        const id = key(patch.collection, patch.id),
          earlier = merged.get(id);
        merged.set(id, earlier ? { ...patch, before: earlier.before } : patch);
      }
      previous.patches = [...merged.values()].filter(
        (p) => !equal(p.before, p.after),
      );
      if (!previous.patches.length) this.past.pop();
    } else
      this.past.push({ projectId: before.id, patches: changes, gestureId });
    if (this.past.length > 50) this.past.shift();
    this.future = [];
  }
  private apply(current: StoryProject, redo: boolean): EditResult {
    const from = redo ? this.future : this.past,
      to = redo ? this.past : this.future,
      change = from.at(-1);
    if (!change)
      return {
        ok: false,
        message: redo ? "Nothing to redo." : "Nothing to undo.",
      };
    if (change.projectId !== current.id)
      return {
        ok: false,
        message: "This artwork history belongs to another story.",
      };
    const entries = snapshot(current);
    for (const p of change.patches)
      if (
        !equal(
          entries.get(key(p.collection, p.id))?.value,
          redo ? p.before : p.after,
        )
      )
        return {
          ok: false,
          message:
            "This artwork changed outside this edit. Its current values were preserved.",
        };
    try {
      const next = structuredClone(current) as unknown as Record<
        string,
        unknown
      >;
      for (const p of change.patches) {
        const value = redo ? p.after : p.before;
        const collection = (next[p.collection] ?? []) as Value[];
        const index = collection.findIndex((v) => v.id === p.id);
        if (p.collection === "chapters") {
          if (index < 0) throw new Error("The chapter no longer exists.");
          const { sceneId, alt, caption, ...content } = collection[index]!;
          collection[index] = value
            ? { ...content, ...structuredClone(value) }
            : { ...content, type: "prose" };
        } else if (value) {
          if (index < 0) collection.push(structuredClone(value));
          else collection[index] = structuredClone(value);
        } else if (index >= 0) collection.splice(index, 1);
        next[p.collection] = collection;
      }
      const project = parseStoryProject(next);
      from.pop();
      to.push(change);
      return { ok: true, project };
    } catch (cause) {
      return {
        ok: false,
        message:
          cause instanceof Error
            ? cause.message
            : "Artwork history could not be applied.",
      };
    }
  }
  undo(current: StoryProject) {
    return this.apply(current, false);
  }
  redo(current: StoryProject) {
    return this.apply(current, true);
  }
}
export function useArtworkHistory(projectId: string | null) {
  const state = useRef({ projectId, history: new ArtworkHistory() });
  const [, refresh] = useState(0);
  if (state.current.projectId !== projectId)
    state.current = { projectId, history: new ArtworkHistory() };
  const history = state.current.history;
  return {
    canUndo: history.canUndo,
    canRedo: history.canRedo,
    commit: (before: StoryProject, after: StoryProject, gestureId?: string) => {
      history.commit(before, after, gestureId);
      refresh((v) => v + 1);
    },
    undo: (current: StoryProject) => {
      const r = history.undo(current);
      refresh((v) => v + 1);
      return r;
    },
    redo: (current: StoryProject) => {
      const r = history.redo(current);
      refresh((v) => v + 1);
      return r;
    },
    reset: () => {
      history.reset();
      refresh((v) => v + 1);
    },
  };
}
