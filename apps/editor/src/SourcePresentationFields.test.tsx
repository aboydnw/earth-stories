// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";
import { useState } from "react";
import {
  COLORMAP_NAMES,
  createDefaultSourceProvenance,
  type ProjectSource,
} from "@earth-stories/story-schema";
import { EarthStoriesProvider } from "@earth-stories/ui";
import { SourcePresentationFields } from "./SourcePresentationFields";

afterEach(cleanup);

function Example({ initial }: { initial?: ProjectSource } = {}) {
  const [source, setSource] = useState<ProjectSource>(
    initial ?? {
      id: "places",
      kind: "local-geojson",
      label: "Places",
      path: "data/places.geojson",
      attribution: null,
      sizeBytes: 1,
      delivery: "included",
      provenance: createDefaultSourceProvenance(),
    },
  );
  return (
    <>
      <SourcePresentationFields source={source} onChange={setSource} />
      <output data-testid="category-colors">
        {JSON.stringify(source.presentation?.categoryColors ?? {})}
      </output>
      <output data-testid="colormap">
        {`${source.presentation?.colormap ?? ""}:${String(
          source.presentation?.colormapReversed ?? false,
        )}`}
      </output>
    </>
  );
}

describe("SourcePresentationFields", () => {
  it("edits named categories with color controls and removes a category", async () => {
    render(
      <EarthStoriesProvider>
        <Example />
      </EarthStoriesProvider>,
    );
    await userEvent.click(
      screen.getByRole("button", { name: /filtering and legend/i }),
    );
    await userEvent.type(
      screen.getByRole("textbox", { name: "Category property" }),
      "landcover",
    );
    await userEvent.click(screen.getByRole("button", { name: "Add category" }));
    await userEvent.type(
      screen.getByRole("textbox", { name: "Category value 1" }),
      "forest",
    );
    fireEvent.change(screen.getByLabelText("Category color 1"), {
      target: { value: ["#", "228833"].join("") },
    });
    expect(screen.getByTestId("category-colors").textContent).toBe(
      JSON.stringify({ forest: ["#", "228833"].join("") }),
    );
    await userEvent.click(
      screen.getByRole("button", { name: "Remove category 1" }),
    );
    expect(screen.getByTestId("category-colors").textContent).toBe("{}");
  });

  it("offers every colormap and reverses the ramp for raster sources", async () => {
    render(
      <EarthStoriesProvider>
        <Example
          initial={{
            id: "dem",
            kind: "cog",
            label: "DEM",
            locator: "data/dem.tif",
            attribution: null,
            sizeBytes: 1,
            delivery: "included",
            provenance: createDefaultSourceProvenance(),
          }}
        />
      </EarthStoriesProvider>,
    );
    await userEvent.click(
      screen.getByRole("button", { name: /map appearance/i }),
    );
    const select = screen.getByRole("combobox", { name: "Colormap" });
    expect(
      Array.from(select.querySelectorAll("option")).map(
        (option) => option.value,
      ),
    ).toEqual([...COLORMAP_NAMES]);
    await userEvent.selectOptions(select, "rdylgn");
    await userEvent.click(
      screen.getByRole("checkbox", { name: /reverse colormap/i }),
    );
    expect(screen.getByTestId("colormap").textContent).toBe("rdylgn:true");
  });
});
