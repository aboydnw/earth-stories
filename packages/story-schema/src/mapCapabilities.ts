/** Source kinds rendered natively by MapLibre in either project or publication form. */
export function supportsGlobeSourceKind(kind: string): boolean {
  return ["local-geojson", "geojson", "pmtiles", "xyz"].includes(kind);
}
