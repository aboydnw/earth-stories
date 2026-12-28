// @vitest-environment jsdom
import { afterEach, expect, it, vi } from "vitest";
import { uploadDataset } from "./uploadDataset";
let transport: FakeXHR;
class FakeXHR {
  upload: { onprogress?: (event: { loaded: number }) => void } = {};
  onload?: () => void;
  onerror?: () => void;
  onabort?: () => void;
  status = 0;
  responseText = "";
  open() {}
  setRequestHeader() {}
  send() {}
  abort() {
    this.onabort?.();
  }
  constructor() {
    transport = this;
  }
}
afterEach(() => vi.unstubAllGlobals());
it("reports transferred bytes and surfaces server errors without inventing a ready dataset", async () => {
  vi.stubGlobal("XMLHttpRequest", FakeXHR);
  const bytes: number[] = [];
  const pending = uploadDataset(new File(["data"], "map.tif"), (value) =>
    bytes.push(value),
  );
  transport.upload.onprogress?.({ loaded: 2 });
  expect(bytes).toEqual([2]);
  transport.status = 413;
  transport.responseText = JSON.stringify({ error: "Dataset too large" });
  transport.onload?.();
  await expect(pending).rejects.toThrow("Dataset too large");
});
it("cancels an in-progress transfer and does not resolve it as an imported dataset", async () => {
  vi.stubGlobal("XMLHttpRequest", FakeXHR);
  const controller = new AbortController();
  const pending = uploadDataset(
    new File(["data"], "map.tif"),
    undefined,
    controller.signal,
  );
  controller.abort();
  await expect(pending).rejects.toMatchObject({ name: "AbortError" });
});
