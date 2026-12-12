import { useEffect, useState } from "react";
import type {
  ArtworkSequence,
  ProjectChapter,
} from "@earth-stories/story-schema";
import {
  ActionButton,
  FormField,
  InspectorSection,
  TextArea,
  TextInput,
} from "@earth-stories/ui";
export function VisualSequenceInspector({
  sequence,
  chapters,
  onChange,
  onRemove,
  onInspect,
}: {
  sequence: ArtworkSequence;
  chapters: ProjectChapter[];
  onChange: (next: ArtworkSequence) => void;
  onRemove: () => void;
  onInspect: (id: string) => void;
}) {
  const [altDraft, setAltDraft] = useState(sequence.alt);
  useEffect(() => setAltDraft(sequence.alt), [sequence.id, sequence.alt]);
  const altError = !altDraft.trim()
    ? "Enter a description. The story keeps the last valid description until you do."
    : altDraft.length > 2000
      ? "Use at most 2,000 characters."
      : undefined;
  return (
    <InspectorSection title="Continuous visual scene">
      <FormField label="Alternative description" required error={altError}>
        <TextArea
          value={altDraft}
          maxLength={2000}
          onChange={(e) => {
            const value = e.target.value;
            setAltDraft(value);
            if (value.trim() && value.length <= 2000)
              onChange({ ...sequence, alt: value });
          }}
        />
      </FormField>
      <FormField label="Caption">
        <TextArea
          maxLength={2000}
          value={sequence.caption}
          onChange={(e) => onChange({ ...sequence, caption: e.target.value })}
        />
      </FormField>
      <p>
        Chapter text stays in the normal content editor. Select a step to
        preview its artwork and motion.
      </p>
      {sequence.steps.map((step) => (
        <ActionButton
          size="sm"
          type="button"
          variant="surface"
          key={step.chapterId}
          onClick={() => onInspect(step.chapterId)}
        >
          {chapters.find((c) => c.id === step.chapterId)?.title ??
            step.chapterId}
        </ActionButton>
      ))}
      <ActionButton
        size="sm"
        type="button"
        tone="danger"
        variant="ghost"
        onClick={onRemove}
      >
        Remove visual scene
      </ActionButton>
    </InspectorSection>
  );
}
