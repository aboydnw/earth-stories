import { randomUUID } from "node:crypto";

type Batch = {
  state: "open" | "cancelling" | "cancelled" | "completed";
  sources: Set<string>;
  removed: Set<string>;
  uploads: Map<Promise<unknown>, () => void>;
  cancellation?: Promise<string[]>;
  touched: number;
};

/** Owns only files created by this upload session, including lost responses. */
export class UploadBatches {
  readonly #batches = new Map<string, Batch>();
  constructor(private readonly remove: (id: string) => Promise<void>) {}

  create(): string {
    for (const [id, batch] of this.#batches) {
      if (
        (["cancelled", "completed"].includes(batch.state) ||
          (batch.state === "open" && batch.uploads.size === 0)) &&
        Date.now() - batch.touched > 3_600_000
      )
        this.#batches.delete(id);
    }
    if (this.#batches.size >= 1024)
      throw Error(
        "Too many upload sessions. Restart the local service before starting another upload.",
      );
    const id = randomUUID();
    this.#batches.set(id, {
      state: "open",
      sources: new Set(),
      removed: new Set(),
      uploads: new Map(),
      touched: Date.now(),
    });
    return id;
  }

  #get(id: string): Batch {
    const batch = this.#batches.get(id);
    if (!batch)
      throw Error(
        "Upload session not found. The session may have expired or the local service restarted; review these files in Data.",
      );
    return batch;
  }

  async upload<T>(
    id: string,
    stop: () => void,
    work: (record: (sourceId: string) => void) => Promise<T>,
  ): Promise<T> {
    const batch = this.#get(id);
    if (batch.state !== "open")
      throw Error("This upload session is cancelled or completed.");
    batch.touched = Date.now();
    // Register before work can yield, so cancellation cannot miss an upload.
    const operation = Promise.resolve().then(() =>
      work((sourceId) => batch.sources.add(sourceId)),
    );
    batch.uploads.set(operation, stop);
    try {
      return await operation;
    } finally {
      batch.uploads.delete(operation);
      batch.touched = Date.now();
    }
  }

  finish(id: string): void {
    const batch = this.#get(id);
    if (batch.state === "completed") return;
    if (batch.state !== "open" || batch.uploads.size)
      throw Error("Upload session is still active or cancelling.");
    batch.state = "completed";
    batch.touched = Date.now();
  }

  async cancel(id: string): Promise<string[]> {
    const batch = this.#get(id);
    if (batch.state === "completed")
      throw Error("This upload session is already completed.");
    if (batch.cancellation) return batch.cancellation;
    batch.touched = Date.now();
    batch.state = "cancelling";
    batch.cancellation = (async () => {
      for (const stop of batch.uploads.values()) stop();
      await Promise.allSettled([...batch.uploads.keys()]);
      const errors: string[] = [];
      for (const sourceId of batch.sources) {
        if (batch.removed.has(sourceId)) continue;
        try {
          await this.remove(sourceId);
          batch.removed.add(sourceId);
        } catch (cause) {
          errors.push(
            cause instanceof Error
              ? cause.message
              : "Could not remove an uploaded file.",
          );
        }
      }
      if (errors.length) throw Error(errors.join(" "));
      batch.state = "cancelled";
      batch.touched = Date.now();
      return [...batch.sources];
    })();
    try {
      return await batch.cancellation;
    } finally {
      batch.cancellation = undefined;
    }
  }
}
