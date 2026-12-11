import type { ProjectChapter } from "@earth-stories/story-schema";
import {
  FormField,
  InspectorSection,
  SelectInput,
  TextInput,
} from "@earth-stories/ui";
export function ChapterLayoutEditor({
  chapter,
  onChange,
}: {
  chapter: ProjectChapter;
  onChange: (next: ProjectChapter) => void;
}) {
  if (!["map", "scrolly", "flyover", "image", "chart"].includes(chapter.type))
    return null;
  return (
    <InspectorSection
      title="Layout"
      description="How this visual sits in the reader."
    >
      <FormField label="Visual width">
        <SelectInput
          value={chapter.layout?.width ?? ""}
          onChange={(e) =>
            onChange({
              ...chapter,
              layout: e.target.value
                ? { width: e.target.value as "inline" | "wide" | "full" }
                : undefined,
            })
          }
        >
          <option value="">Reader default</option>
          <option value="inline">Inline</option>
          <option value="wide">Wide</option>
          <option value="full">Full width</option>
        </SelectInput>
      </FormField>
      {(chapter.type === "map" ||
        chapter.type === "scrolly" ||
        chapter.type === "flyover") && (
        <FormField
          label="Map caption"
          hint="Shown below the map, beside its source credits."
        >
          <TextInput
            value={chapter.caption ?? ""}
            onChange={(e) => onChange({ ...chapter, caption: e.target.value })}
          />
        </FormField>
      )}
    </InspectorSection>
  );
}
