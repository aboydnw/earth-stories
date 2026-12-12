export interface PreviewDependencies {
  saveDraft(): Promise<{ id: string; revision: string }>;
  navigate(id: string): void;
  showError(error: unknown): void;
}

/** Keep the editor and its edits in place until the saved preview is ready. */
export async function openReaderPreview(d: PreviewDependencies): Promise<void> {
  try {
    const saved = await d.saveDraft();
    d.navigate(saved.id);
  } catch (error) {
    d.showError(error);
  }
}
