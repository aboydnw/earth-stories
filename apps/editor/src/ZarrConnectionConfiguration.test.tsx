// @vitest-environment jsdom
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { EarthStoriesProvider } from "@earth-stories/ui";
import { ZarrConnectionConfiguration } from "./ZarrConnectionConfiguration";
afterEach(cleanup);
it("requires an explicit variable and geographic grid and retains the authored range", () => {
  const onChange = vi.fn();
  render(
    <EarthStoriesProvider>
      <ZarrConnectionConfiguration
        discovery={{
          url: "https://example.com/cube.zarr",
          kind: "zarr",
          reachable: true,
          cors: true,
          byteRanges: true,
          issues: [],
          contentType: null,
          sizeBytes: null,
          details: {
            variables: [
              {
                name: "temperature",
                dimensions: ["y", "x"],
                shape: [4, 4],
                attributes: {
                  "proj:code": "EPSG:4326",
                  "spatial:dimensions": ["y", "x"],
                  "spatial:transform": [1, 0, -2, 0, -1, 2],
                },
              },
            ],
          },
        }}
        onChange={onChange}
      />
    </EarthStoriesProvider>,
  );
  expect(onChange).toHaveBeenLastCalledWith(null);
  fireEvent.change(screen.getByLabelText("Zarr variable"), {
    target: { value: "temperature" },
  });
  fireEvent.change(screen.getByLabelText("Color range maximum"), {
    target: { value: "300" },
  });
  expect(onChange.mock.lastCall?.[0]).toMatchObject({
    variable: "temperature",
    selection: {},
    geozarr: { crs: "EPSG:4326" },
    presentation: { rescale: [0, 300] },
  });
  fireEvent.change(screen.getByLabelText("Horizontal dimension"), {
    target: { value: "y" },
  });
  expect(onChange).toHaveBeenLastCalledWith(null);
});
