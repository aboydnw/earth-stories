import { useState } from "react";
import {
  scientificEvidenceFields,
  type ScientificEvidence,
} from "@earth-stories/story-schema";
import {
  CollapsibleSection,
  FormField,
  NumberInput,
  TextArea,
} from "@earth-stories/ui";

export function ScientificEvidenceFields({
  value,
  onChange,
}: {
  value?: ScientificEvidence;
  onChange: (value: ScientificEvidence | undefined) => void;
}) {
  const [countErrors, setCountErrors] = useState<Record<string, string>>({});
  function update(key: keyof ScientificEvidence, raw: string) {
    const next = { ...value };
    if (key === "trainingCount" || key === "validationCount") {
      const n = Number(raw);
      const invalid = raw !== "" && (!Number.isSafeInteger(n) || n < 0);
      setCountErrors((errors) => ({
        ...errors,
        [key]: invalid ? "Use a whole number of zero or more." : "",
      }));
      if (invalid) return;
      if (raw === "") delete next[key];
      else next[key] = n;
    } else if (raw.trim()) next[key] = raw;
    else delete next[key];
    onChange(Object.keys(next).length ? next : undefined);
  }
  return (
    <CollapsibleSection
      title="Scientific evidence"
      summary="Author-supplied methods and limitations"
    >
      <p>
        Describe the evidence behind this dataset. Leave unknown values blank.
        These details are published with the map; they are not inferred or
        independently verified.
      </p>
      <div className="source-provenance-fields__grid">
        {scientificEvidenceFields.map(([key, label]) => (
          <FormField key={key} label={label} error={countErrors[key]}>
            {key === "trainingCount" || key === "validationCount" ? (
              <NumberInput
                min={0}
                step={1}
                value={value?.[key] ?? ""}
                onChange={(e) => update(key, e.target.value)}
              />
            ) : (
              <TextArea
                rows={2}
                maxLength={4000}
                value={value?.[key] ?? ""}
                onChange={(e) => update(key, e.target.value)}
              />
            )}
          </FormField>
        ))}
      </div>
    </CollapsibleSection>
  );
}
