import { useState } from "react";
import type {
  ProjectChapter,
  ProjectSource,
} from "@earth-stories/story-schema";
import {
  ActionButton,
  SelectInput,
  FormField,
  InspectorSection,
  TextArea,
  TextInput,
} from "@earth-stories/ui";
import { ChapterContentSection } from "./ChapterContentSection";

type ImageChapter = Extract<ProjectChapter, { type: "image" }>;
export function ImageChapterEditor({
  chapter,
  sources,
  projectId,
  onChange,
  onEditSource,
  onUploadFile,
}: {
  chapter: ImageChapter;
  sources: ProjectSource[];
  sourceUsage: Record<string, number>;
  projectId?: string;
  onChange: (next: ImageChapter) => void;
  onEditSource: (id: string) => void;
  onAddData: () => void;
  onUploadFile?: (file: File, chapterId: string) => Promise<void>;
}) {
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const images = sources.filter(({ kind }) => kind === "image");
  const source = images.find(({ id }) => id === chapter.sourceId);
  return (
    <div className="chapter-type-editor">
      <ChapterContentSection
        chapter={chapter}
        onChange={(next) => onChange(next as ImageChapter)}
        titleOnly
      />
      <InspectorSection title="Image">
        {source && "path" in source ? (
          <img
            className="chapter-image-thumbnail"
            src={
              projectId
                ? `/api/projects/${encodeURIComponent(projectId)}/assets/${source.path
                    .split("/")
                    .map(encodeURIComponent)
                    .join("/")}`
                : source.path
            }
            alt=""
          />
        ) : null}
        <FormField
          label={source ? "Replace image" : "Upload image"}
          hint="PNG, JPEG, WebP, or GIF."
          error={uploadError ?? undefined}
        >
          <input
            type="file"
            accept=".png,.jpg,.jpeg,.webp,.gif"
            disabled={uploading}
            onChange={async (event) => {
              const file = event.target.files?.[0];
              event.target.value = "";
              if (!file || !onUploadFile) return;
              setUploading(true);
              setUploadError(null);
              try {
                await onUploadFile(file, chapter.id);
              } catch (error) {
                setUploadError(
                  error instanceof Error
                    ? error.message
                    : "The image could not be uploaded.",
                );
              } finally {
                setUploading(false);
              }
            }}
          />
        </FormField>
        {uploading ? <p role="status">Uploading image…</p> : null}
        {images.length ? (
          <FormField label="Or choose a story image">
            <SelectInput
              value={source?.id ?? ""}
              disabled={uploading}
              onChange={(event) => {
                if (event.target.value)
                  onChange({ ...chapter, sourceId: event.target.value });
              }}
            >
              <option value="">Choose an image</option>
              {images.map((image) => (
                <option key={image.id} value={image.id}>
                  {image.label}
                </option>
              ))}
            </SelectInput>
          </FormField>
        ) : null}
        {source ? (
          <ActionButton
            type="button"
            size="sm"
            variant="ghost"
            onClick={() => onEditSource(source.id)}
          >
            Edit shared source
          </ActionButton>
        ) : null}
      </InspectorSection>
      <InspectorSection
        title="Alternative text"
        description="Describe the information or meaning carried by the image."
      >
        <FormField
          label="Alternative text"
          error={
            !chapter.alt.trim()
              ? "Add alternative text before publishing."
              : undefined
          }
        >
          <TextInput
            value={chapter.alt}
            onChange={(event) =>
              onChange({ ...chapter, alt: event.target.value })
            }
          />
        </FormField>
      </InspectorSection>
      <InspectorSection title="Caption">
        <div className="chapter-editor-fields">
          <FormField label="Caption">
            <TextInput
              value={chapter.caption}
              onChange={(event) =>
                onChange({ ...chapter, caption: event.target.value })
              }
            />
          </FormField>
          <FormField label="Narrative">
            <TextArea
              rows={5}
              value={chapter.narrative}
              onChange={(event) =>
                onChange({ ...chapter, narrative: event.target.value })
              }
            />
          </FormField>
        </div>
      </InspectorSection>
    </div>
  );
}
