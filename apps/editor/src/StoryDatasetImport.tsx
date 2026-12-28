import { useRef } from "react";
import type { ProjectSource } from "@earth-stories/story-schema";
import { DatasetUploadQueue } from "./DatasetUploadQueue";

/** Story maps share the library's copy, preparation and configuration queue. */
export function StoryDatasetImport({
  onPrepared,
}: {
  onPrepared(source: ProjectSource, additional: boolean): void | Promise<void>;
}) {
  const attached = useRef(new Set<string>());
  const attachmentTail = useRef<Promise<void>>(Promise.resolve());
  return (
    <DatasetUploadQueue
      onPrepared={(source) => {
        const attaching = attachmentTail.current
          .catch(() => {})
          .then(async () => {
            if (source.kind === "csv" || source.kind === "image")
              throw new Error(
                "This dataset is in your library, but cannot be used as a map layer. For CSV/TSV, prepare coordinates or WKT geometry instead of a table-only copy.",
              );
            if (attached.current.has(source.id)) return;
            await onPrepared(source, attached.current.size > 0);
            attached.current.add(source.id);
          });
        attachmentTail.current = attaching;
        return attaching;
      }}
    />
  );
}
