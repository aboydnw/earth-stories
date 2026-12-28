import {
  datasetImportSchema,
  type DatasetImport,
  projectSourceSchema,
} from "@earth-stories/story-schema";
export function uploadDataset(
  file: File,
  onProgress?: (bytes: number) => void,
  signal?: AbortSignal,
  batchId?: string,
) {
  return new Promise<
    ReturnType<typeof projectSourceSchema.parse> | DatasetImport
  >((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    const abort = () => xhr.abort();
    const clean = () => signal?.removeEventListener("abort", abort);
    if (signal?.aborted) {
      reject(new DOMException("Upload cancelled", "AbortError"));
      return;
    }
    xhr.open(
      "POST",
      `/api/data-library?filename=${encodeURIComponent(file.name)}${batchId ? `&batchId=${encodeURIComponent(batchId)}` : ""}`,
    );
    xhr.setRequestHeader(
      "Content-Type",
      file.type || "application/octet-stream",
    );
    xhr.upload.onprogress = (event) => onProgress?.(event.loaded);
    xhr.onload = () => {
      clean();
      try {
        const body = JSON.parse(xhr.responseText);
        if (xhr.status < 200 || xhr.status >= 300)
          throw Error(body.error || "Could not add the dataset.");
        resolve(
          body.kind === "dataset-import"
            ? datasetImportSchema.parse(body)
            : projectSourceSchema.parse(body),
        );
      } catch (cause) {
        reject(cause);
      }
    };
    xhr.onerror = () => {
      clean();
      reject(
        Error(
          "The local service could not receive the file. Check that Earth Stories is running, then retry.",
        ),
      );
    };
    xhr.onabort = () => {
      clean();
      reject(new DOMException("Upload cancelled", "AbortError"));
    };
    signal?.addEventListener("abort", abort, { once: true });
    xhr.send(file);
  });
}
