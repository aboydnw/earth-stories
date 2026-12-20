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

it("expires abandoned sessions without deleting files or expiring active uploads", async () => {
  const now = vi.spyOn(Date, "now").mockReturnValue(0);
  try {
    const remove = vi.fn(async (_id: string) => {});
    const batches = new UploadBatches(remove);
    const abandoned = batches.create();
    await batches.upload(abandoned, vi.fn(), async (record) =>
      record("retained"),
    );
    const active = batches.create();
    let finish!: () => void;
    const uploading = batches.upload(active, vi.fn(), async () => {
      await new Promise<void>((resolve) => {
        finish = resolve;
      });
    });
    await Promise.resolve();
    now.mockReturnValue(3_600_001);
    batches.create();
    await expect(batches.cancel(abandoned)).rejects.toThrow(/expired/);
    expect(remove).not.toHaveBeenCalled();
    finish();
    await uploading;
    // Settling a long copy refreshes the idle timeout.
    batches.create();
    await expect(batches.cancel(active)).resolves.toEqual([]);
  } finally {
    now.mockRestore();
  }
});

it("reclaims idle session capacity but keeps failed cleanup retryable", async () => {
  const now = vi.spyOn(Date, "now").mockReturnValue(0);
  try {
    const remove = vi.fn(async (_id: string) => {
      throw Error("busy");
    });
    const batches = new UploadBatches(remove);
    const failed = batches.create();
    await batches.upload(failed, vi.fn(), async (record) => record("file"));
    await expect(batches.cancel(failed)).rejects.toThrow("busy");
    for (let n = 1; n < 1024; n++) batches.create();
    expect(() => batches.create()).toThrow(/Too many/);
    now.mockReturnValue(3_600_001);
    expect(() => batches.create()).not.toThrow();
    await expect(batches.cancel(failed)).rejects.toThrow("busy");
    expect(remove).toHaveBeenCalledTimes(2);
  } finally {
    now.mockRestore();
  }
});
