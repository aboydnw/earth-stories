import { expect, it, vi } from "vitest";
import { UploadBatches } from "./upload-batches.js";

it("waits for an interrupted upload and removes even a late committed file", async () => {
  const remove = vi.fn(async (_id: string) => {});
  const batches = new UploadBatches(remove);
  const id = batches.create();
  let finish!: () => void;
  const stop = vi.fn();
  const upload = batches.upload(id, stop, async (record) => {
    await new Promise<void>((resolve) => {
      finish = resolve;
    });
    record("late-file");
  });
  const cancelled = batches.cancel(id);
  expect(stop).toHaveBeenCalledOnce();
  expect(remove).not.toHaveBeenCalled();
  await expect(batches.upload(id, vi.fn(), async () => {})).rejects.toThrow(
    /cancel/i,
  );
  finish();
  await upload;
  expect(await cancelled).toEqual(["late-file"]);
  expect(remove).toHaveBeenCalledWith("late-file");
  expect(await batches.cancel(id)).toEqual(["late-file"]);
  expect(remove).toHaveBeenCalledOnce();
});

it("removes ready files too, retries failed cleanup, and leaves other batches alone", async () => {
  const remove = vi.fn(async (id: string) => {
    if (id === "busy" && remove.mock.calls.length < 3)
      throw Error("Still used by a story");
  });
  const batches = new UploadBatches(remove);
  const id = batches.create();
  const other = batches.create();
  await batches.upload(id, vi.fn(), async (record) => {
    record("ready");
    record("busy");
  });
  await batches.upload(other, vi.fn(), async (record) => {
    record("unrelated");
  });
  await expect(batches.cancel(id)).rejects.toThrow("Still used by a story");
  expect(await batches.cancel(id)).toEqual(["ready", "busy"]);
  expect(remove.mock.calls.map(([id]) => id)).toEqual([
    "ready",
    "busy",
    "busy",
  ]);
  batches.finish(other);
  await expect(batches.cancel(other)).rejects.toThrow(/completed/i);
});
