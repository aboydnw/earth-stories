import { expect, it } from "vitest";
import {
  rawDatasetFormat,
  GEOJSON_PREPARATION_BYTES,
} from "./datasetImport.js";
it("keeps small GeoJSON direct and prepares larger collections before map access", () => {
  expect(rawDatasetFormat("places.geojson", 1000)).toBe(null);
  expect(rawDatasetFormat("places.geojson", GEOJSON_PREPARATION_BYTES)).toBe(
    "geojson",
  );
  expect(rawDatasetFormat("points.CSV")).toBe("csv");
  expect(rawDatasetFormat("cube.zarr")).toBe(null);
});
