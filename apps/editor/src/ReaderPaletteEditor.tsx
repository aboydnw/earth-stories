import {
  resolveReaderPalette,
  type ReaderTheme,
  paletteRoles,
  type ReaderPalette,
} from "@earth-stories/story-schema";
import {
  ActionButton,
  FormField,
  InspectorSection,
  TextInput,
} from "@earth-stories/ui";
const labels = {
  background: "Background",
  surface: "Surface",
  text: "Text",
  mutedText: "Muted text",
  accent: "Accent",
  accentText: "Accent text",
};
export function ReaderPaletteEditor({
  value,
  theme = "cng",
  onChange,
}: {
  value?: ReaderPalette;
  theme?: ReaderTheme;
  onChange: (value: ReaderPalette | undefined) => void;
}) {
  return (
    <InspectorSection
      title="Reader colors"
      description="These colors apply to your story, including illustrated scenes."
    >
      <div className="field-row">
        {paletteRoles.map((role) => (
          <FormField key={role} label={labels[role]}>
            <TextInput
              type="color"
              value={resolveReaderPalette(value, theme)[role]}
              onChange={(e) => onChange({ ...value, [role]: e.target.value })}
            />
          </FormField>
        ))}
      </div>
      <ActionButton
        size="sm"
        type="button"
        variant="ghost"
        disabled={!value}
        onClick={() => onChange(undefined)}
      >
        Use theme colors
      </ActionButton>
    </InspectorSection>
  );
}
