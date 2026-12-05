import { constants } from "node:fs";
import { open, rename, rm, lstat } from "node:fs/promises";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import {
  artworkWorkflowCheckpointSchema,
  type ArtworkWorkflowCheckpoint,
} from "@earth-stories/story-schema";
export interface WorkflowStore {
  read(): Promise<ArtworkWorkflowCheckpoint | null>;
  write(value: ArtworkWorkflowCheckpoint): Promise<void>;
}
/** The caller supplies an already contained private job directory, never a model path. */
export function workflowStore(directory: string): WorkflowStore {
  const path = join(directory, "workflow.json");
  return {
    async read() {
      let file;
      try {
        file = await open(path, constants.O_RDONLY | constants.O_NOFOLLOW);
      } catch (e) {
        if ((e as NodeJS.ErrnoException).code === "ENOENT") return null;
        throw e;
      }
      try {
        const st = await file.stat();
        if (!st.isFile() || st.size > 16 * 1024 * 1024)
          throw Error("Invalid workflow checkpoint.");
        return artworkWorkflowCheckpointSchema.parse(
          JSON.parse(await file.readFile("utf8")),
        );
      } finally {
        await file.close();
      }
    },
    async write(value) {
      const data = JSON.stringify(artworkWorkflowCheckpointSchema.parse(value));
      if (Buffer.byteLength(data) > 16 * 1024 * 1024)
        throw Error("Workflow checkpoint too large.");
      if ((await lstat(directory)).isSymbolicLink())
        throw Error("Invalid workflow directory.");
      const temporary = join(directory, `.workflow-${randomUUID()}.tmp`);
      const f = await open(temporary, "wx", 0o600);
      try {
        await f.writeFile(data);
        await f.sync();
      } finally {
        await f.close();
      }
      try {
        await rename(temporary, path);
      } finally {
        await rm(temporary, { force: true });
      }
    },
  };
}
