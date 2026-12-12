import { describe, expect, it, vi } from "vitest";
import { openReaderPreview } from "./openReaderPreview";
describe("reader preview handoff", () => {
  it("navigates in the current tab only after saving succeeds", async () => {
    let complete!: (value: { id: string; revision: string }) => void;
    const saving = new Promise<{ id: string; revision: string }>((resolve) => {
      complete = resolve;
    });
    const navigate = vi.fn();
    const pending = openReaderPreview({
      saveDraft: () => saving,
      navigate,
      showError: vi.fn(),
    });
    expect(navigate).not.toHaveBeenCalled();
    complete({ id: "saved", revision: "one" });
    await pending;
    expect(navigate).toHaveBeenCalledExactlyOnceWith("saved");
  });
  it("keeps the editor open and reports a failed save", async () => {
    const navigate = vi.fn(),
      showError = vi.fn(),
      error = new Error("Disk full");
    await openReaderPreview({
      saveDraft: async () => {
        throw error;
      },
      navigate,
      showError,
    });
    expect(navigate).not.toHaveBeenCalled();
    expect(showError).toHaveBeenCalledWith(error);
  });
});
