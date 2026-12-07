import type {
  ProjectChapter,
  ProjectSource,
} from "@earth-stories/story-schema";
import {
  FormField,
  InspectorSection,
  TextInput,
  TextArea,
} from "@earth-stories/ui";
import { ChapterContentSection } from "./chapter-editors/ChapterContentSection";
type Illustrated = Extract<ProjectChapter, { type: "illustrated" }>;
/** Chapter-owned copy stays here; all scene controls live in ArtworkInspector. */
export function IllustrationInspector({
  chapter,
  onChange,
}: {
  chapter: Illustrated;
  onChange: (chapter: Illustrated) => void;
  sources?: ProjectSource[];
  sourceUsage?: Record<string, number>;
  onEditSource?: (id: string) => void;
  onAddData?: () => void;
}) {
  return (
    <div className="chapter-type-editor">
      <ChapterContentSection
        chapter={chapter}
        onChange={(next) => onChange(next as Illustrated)}
      />
      <InspectorSection title="Illustration description">
        <FormField label="Alternative description">
          <TextArea
            value={chapter.alt}
            onChange={(e) => onChange({ ...chapter, alt: e.target.value })}
          />
        </FormField>
        <FormField label="Caption">
          <TextInput
            value={chapter.caption}
            onChange={(e) => onChange({ ...chapter, caption: e.target.value })}
          />
        </FormField>
      </InspectorSection>
    </div>
  );
}
