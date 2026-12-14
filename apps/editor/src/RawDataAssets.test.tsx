// @vitest-environment jsdom
import { EarthStoriesProvider } from "@earth-stories/ui";
import type { ReactElement } from "react";

function render(ui: ReactElement) {
  return testingRender(ui, { wrapper: EarthStoriesProvider });
}

import { useState } from "react";
import {
  cleanup,
  fireEvent,
  render as testingRender,
  screen,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import type { StoryProject } from "@earth-stories/story-schema";
import type { ConversionJobSnapshot } from "./api";
import { RawDataAssets, type MultidimChoice } from "./RawDataAssets";
afterEach(cleanup);
it("retains multidimensional selection and passes the selected raw asset to preparation", async () => {
  const asset = {
    id: "climate",
    label: "Climate",
    format: "netcdf",
    path: "assets/climate.nc",
    preparedSourceId: null,
  };
  const project = {
    dataAssets: [asset],
    sources: [],
  } as unknown as StoryProject;
  const job = {
    id: "inspect",
    status: "succeeded",
    events: [
      {
        type: "result",
        output: {
          variables: [
            {
              name: "temperature",
              dimensions: ["time", "lat", "lon"],
              shape: [3, 20, 20],
            },
            {
              name: "rainfall",
              dimensions: ["time", "lat", "lon"],
              shape: [5, 20, 20],
            },
          ],
        },
      },
    ],
  } as unknown as ConversionJobSnapshot;
  const onRun = vi.fn();
  function Harness() {
    const [choices, setChoices] = useState<Record<string, MultidimChoice>>({
      other: { variable: "unchanged", selection: {} },
    });
    return (
      <>
        <RawDataAssets
          project={project}
          dataSearch="clim"
          conversionJobs={{ climate: job }}
          multidimChoices={choices}
          setMultidimChoices={setChoices}
          onRun={onRun}
          onRetry={vi.fn()}
          onReview={vi.fn()}
        />
        <output>{JSON.stringify(choices)}</output>
      </>
    );
  }
  render(<Harness />);
  fireEvent.change(screen.getByRole("spinbutton", { name: /time index/ }), {
    target: { value: "99" },
  });
  expect(JSON.parse(screen.getByRole("status").textContent!)).toEqual({
    other: { variable: "unchanged", selection: {} },
    climate: { variable: "temperature", selection: { time: 2 } },
  });
  await userEvent.selectOptions(
    screen.getByRole("combobox", { name: "Variable" }),
    "rainfall",
  );
  expect(JSON.parse(screen.getByRole("status").textContent!).climate).toEqual({
    variable: "rainfall",
    selection: {},
  });
  await userEvent.click(screen.getByRole("button", { name: "Prepare" }));
  expect(onRun).toHaveBeenCalledWith(asset, "prepare");
});
