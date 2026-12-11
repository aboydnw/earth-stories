/** New authored reader fields require a version older readers cannot silently strip. */
export function usesManualStorytelling(project: {
  publication: { theme: string };
  chapters: ReadonlyArray<{
    type: string;
    layout?: unknown;
    layerOverrides?: unknown;
    caption?: unknown;
    overlayPosition?: unknown;
  }>;
}): boolean {
  return (
    project.publication.theme === "article" ||
    project.chapters.some(
      (chapter) =>
        chapter.layout !== undefined ||
        chapter.layerOverrides !== undefined ||
        chapter.overlayPosition === "below" ||
        (["map", "scrolly", "flyover"].includes(chapter.type) &&
          chapter.caption !== undefined),
    )
  );
}

/** Layer membership in authoring and publication contracts; never promotes overlays. */
export function mapLayerIds(chapter: {
  type?: string;
  sourceId?: string | null;
  overlaySourceIds?: readonly string[];
  assetId?: string | null;
  overlayAssetIds?: readonly string[];
}): string[] {
  const primary = chapter.sourceId ?? chapter.assetId;
  return [
    ...(primary ? [primary] : []),
    ...(chapter.overlaySourceIds ?? chapter.overlayAssetIds ?? []),
  ];
}
