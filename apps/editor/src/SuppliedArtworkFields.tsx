import { useRef, useState } from "react";
import type { ReferenceInput } from "@earth-stories/story-schema";
import {
  ActionButton,
  FileInput,
  FormField,
  StatusNotice,
  TextInput,
} from "@earth-stories/ui";
import { prepareArtworkImage } from "./api";
import { normalizeArtworkFile } from "./artwork-file";
export function SuppliedArtworkFields({
  references,
  onChange,
  disabled,
  onBusy,
}: {
  references: ReferenceInput[];
  onChange: (references: ReferenceInput[]) => void;
  disabled: boolean;
  onBusy: (busy: boolean) => void;
}) {
  const [error, setError] = useState("");
  const lock = useRef(false);
  const currentReferences = useRef(references);
  currentReferences.current = references;
  const originalDimensions = useRef<{
    data: string;
    width: number;
    height: number;
  } | null>(null);
  const images = references.filter(
    (r): r is Extract<ReferenceInput, { kind: "upload" }> =>
      r.kind === "upload" && Boolean(r.artworkRole),
  );
  const original = images.find((r) => r.artworkRole === "original");
  async function upload(files: FileList | null, role: "original" | "layer") {
    if (!files?.length || lock.current) return;
    const selected = Array.from(files);
    lock.current = true;
    onBusy(true);
    setError("");
    try {
      if (
        role === "layer" &&
        (!original || images.length + selected.length > 7)
      )
        throw new Error(
          "Add an original first, then up to six prepared layers.",
        );
      const prepared: ReferenceInput[] = [];
      let originalSize = null;
      if (role === "layer" && original) {
        if (originalDimensions.current?.data !== original.data) {
          const image = await prepareArtworkImage(original.data);
          originalDimensions.current = {
            data: original.data,
            width: image.width,
            height: image.height,
          };
        }
        originalSize = originalDimensions.current;
      }
      for (const file of selected) {
        if (file.size > 20 * 1024 * 1024)
          throw new Error(`${file.name} exceeds 20 MiB.`);
        if (!/\.(png|jpe?g|webp)$/i.test(file.name))
          throw new Error("Use PNG, JPEG or WebP artwork.");
        const data = await normalizeArtworkFile(file);
        const image = await prepareArtworkImage(data);
        if (
          Math.min(image.width, image.height) < 100 ||
          Math.min(image.width, image.height) /
            Math.max(image.width, image.height) <
            100 / 4096
        )
          throw new Error(
            "Use artwork with both edges at least 100 pixels and a less extreme aspect ratio.",
          );
        if (role === "original")
          originalDimensions.current = {
            data: image.data,
            width: image.width,
            height: image.height,
          };
        if (
          originalSize &&
          (image.width !== originalSize.width ||
            image.height !== originalSize.height)
        )
          throw new Error(
            "Prepared layers must use the same full canvas dimensions as the original.",
          );
        prepared.push({
          kind: "upload",
          name: (file.name.replace(/\.[^.]+$/, "") || "Illustration").slice(
            0,
            200,
          ),
          classification: "visual-style",
          mediaType: "image/png",
          data: image.data,
          artworkRole: role,
          usage: "reference",
          allowDerivatives: true,
        });
      }
      // Preparation is asynchronous; retain edits made to other references while it ran.
      const retained =
        role === "original"
          ? currentReferences.current.filter(
              (r) => r.kind !== "upload" || !r.artworkRole,
            )
          : currentReferences.current;
      if (retained.length + prepared.length > 20)
        throw new Error(
          "Use at most 20 references and artwork files combined.",
        );
      if (
        [...retained, ...prepared].reduce(
          (n, r) =>
            n +
            (r.kind === "upload" && r.artworkRole
              ? (r.data.length * 3) / 4
              : 0),
          0,
        ) >
        60 * 1024 * 1024
      )
        throw new Error(
          "Keep the illustration and layers below 60 MiB combined.",
        );
      onChange([...retained, ...prepared]);
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Could not prepare artwork.",
      );
    } finally {
      lock.current = false;
      onBusy(false);
    }
  }
  return (
    <section aria-label="Supplied illustration">
      <h2>Your illustration</h2>
      <p>
        Give the story a visual starting point for colors, texture and
        composition. The original does not have to appear in the story. You’ll
        review the whole result before applying it.
      </p>
      <FormField
        label="Original illustration"
        hint="PNG, JPEG or WebP, up to 20 MiB. One image is enough; replacing it clears any prepared layers."
      >
        <FileInput
          accept=".png,.jpg,.jpeg,.webp"
          disabled={disabled}
          onChange={(e) => {
            void upload(e.target.files, "original");
            e.target.value = "";
          }}
        />
      </FormField>
      {original ? (
        <>
          <p>
            The current AI connection can compose scenes and vectors. Generative
            image editing is unavailable on this connection; allowing
            derivatives does not enable it. Prepared layers can move
            independently.
          </p>
          <FormField
            label="Prepared layers (optional)"
            hint="Up to six full-canvas PNG or WebP layers, prepared by you. Keep the original canvas size; use transparency around isolated objects. There is no automatic separation."
          >
            <FileInput
              multiple
              accept=".png,.webp"
              disabled={disabled || images.length >= 7}
              onChange={(e) => {
                void upload(e.target.files, "layer");
                e.target.value = "";
              }}
            />
          </FormField>
        </>
      ) : null}
      {images.map((image) => (
        <div
          className="story-creation__reference"
          key={references.indexOf(image)}
        >
          <img
            src={`data:image/png;base64,${image.data}`}
            alt={image.name}
            width={96}
            height={64}
            style={{ objectFit: "contain" }}
          />
          <FormField
            label={
              image.artworkRole === "original"
                ? "Illustration description"
                : "Layer description"
            }
          >
            <TextInput
              maxLength={200}
              value={image.name}
              disabled={disabled}
              onChange={(e) =>
                onChange(
                  references.map((r) =>
                    r === image ? { ...image, name: e.target.value } : r,
                  ),
                )
              }
            />
          </FormField>
          <label>
            <input
              type="checkbox"
              disabled={disabled}
              checked={image.usage === "display"}
              onChange={(e) =>
                onChange(
                  references.map((r) =>
                    r === image
                      ? {
                          ...image,
                          usage: e.target.checked ? "display" : "reference",
                        }
                      : r,
                  ),
                )
              }
            />
            Include this image in the story
          </label>
          <label>
            <input
              type="checkbox"
              disabled={disabled}
              checked={image.allowDerivatives ?? false}
              onChange={(e) =>
                onChange(
                  references.map((r) =>
                    r === image
                      ? { ...image, allowDerivatives: e.target.checked }
                      : r,
                  ),
                )
              }
            />
            Allow adapted artwork from this reference
          </label>
          <ActionButton
            size="sm"
            type="button"
            tone="danger"
            variant="ghost"
            disabled={disabled}
            onClick={() =>
              onChange(
                references.filter((r) =>
                  image.artworkRole === "original"
                    ? r.kind !== "upload" || !r.artworkRole
                    : r !== image,
                ),
              )
            }
          >
            Remove {image.artworkRole === "original" ? "illustration" : "layer"}
          </ActionButton>
        </div>
      ))}
      {error ? (
        <StatusNotice title="Artwork needs attention" tone="danger">
          {error}
        </StatusNotice>
      ) : null}
    </section>
  );
}
