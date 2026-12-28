// @vitest-environment jsdom
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import { EarthStoriesProvider } from "@earth-stories/ui";
import { projectSourceSchema } from "@earth-stories/story-schema";
import { WorkspaceRasterPreparation } from "./WorkspaceRasterPreparation";
import {
  startWorkspaceRasterPreparation,
  useOriginalWorkspaceRaster,
  getConversionJob,
  actOnConversionJob,
} from "./api";
vi.mock("./api", () => ({
  startWorkspaceRasterPreparation: vi.fn(),
  useOriginalWorkspaceRaster: vi.fn(),
  getConversionJob: vi.fn(),
  actOnConversionJob: vi.fn(),
}));
afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});
const source = projectSourceSchema.parse({
  id: "12345678-1234-1234-1234-123456789012",
  label: "Classes",
  kind: "cog",
  locator: "workspace-data/12345678-1234-1234-1234-123456789012/data.tif",
  delivery: "included",
});
const job = {
  id: "job",
  projectId: "workspace:source",
  status: "running" as const,
  events: [],
  createdAt: "now",
  updatedAt: "now",
};
function show(onPrepared = vi.fn()) {
  render(
    <EarthStoriesProvider>
      <WorkspaceRasterPreparation
        source={source}
        openRequest={1}
        onPrepared={onPrepared}
      />
    </EarthStoriesProvider>,
  );
  return onPrepared;
}
it("prepares a copy and reports the validated source only after completion", async () => {
  vi.mocked(startWorkspaceRasterPreparation).mockResolvedValue(job);
  const prepared = { ...source, id: "prepared", label: "Classes (prepared)" };
  let finish!: (value: any) => void;
  vi.mocked(getConversionJob).mockImplementation(
    () =>
      new Promise((resolve) => {
        finish = resolve;
      }),
  );
  const done = show();
  expect(
    await screen.findByText("Creating a Cloud Optimized GeoTIFF (COG)"),
  ).toBeTruthy();
  await waitFor(() => expect(finish).toBeTypeOf("function"), { timeout: 2000 });
  finish({
    ...job,
    status: "succeeded",
    events: [
      {
        protocol: "earth-stories/conversion/v1",
        requestId: "job",
        type: "result",
        status: "succeeded",
        output: { source: prepared },
        tools: [],
        warnings: [],
      },
    ],
  });
  const openMap = await screen.findByRole("button", { name: "Open map" });
  expect(done).not.toHaveBeenCalled();
  expect(
    screen.getByText("COG validation passed. Your original file is preserved."),
  ).toBeTruthy();
  expect(
    screen.getByText("Validate COG").closest("li")?.getAttribute("data-state"),
  ).toBe("complete");
  await userEvent.click(openMap);
  await waitFor(
    () =>
      expect(done).toHaveBeenCalledWith(projectSourceSchema.parse(prepared)),
    { timeout: 2000 },
  );
  expect(startWorkspaceRasterPreparation).toHaveBeenCalledWith(source.id);
});
it("waits for explicit tool-install approval and permits cancellation", async () => {
  const pending = {
    ...job,
    status: "awaiting-approval" as const,
    events: [
      {
        protocol: "earth-stories/conversion/v1" as const,
        requestId: "job",
        type: "provisioning-disclosure" as const,
        capability: "raster" as const,
        capabilityName: "Raster preparation",
        versions: ["GDAL test"],
        estimatedBytes: 1000000,
        estimateKind: "estimated-apparent-installed-footprint" as const,
        destination: "tools",
        credits: [{ name: "rio-cogeo", license: "BSD-3-Clause" }],
      },
    ],
  };
  vi.mocked(startWorkspaceRasterPreparation).mockResolvedValue(pending);
  vi.mocked(actOnConversionJob).mockResolvedValue({
    ...job,
    status: "cancelled",
  });
  show();
  expect(
    await screen.findByRole("button", { name: "Install tools and continue" }),
  ).toBeTruthy();
  expect(actOnConversionJob).not.toHaveBeenCalled();
  await userEvent.click(
    screen.getByRole("button", { name: "Cancel preparation" }),
  );
  expect(actOnConversionJob).toHaveBeenCalledWith("job", "cancel");
  expect(
    await screen.findByRole("button", { name: "Retry preparation" }),
  ).toBeTruthy();
});
it("keeps worker failures recoverable without reporting a prepared source", async () => {
  vi.mocked(startWorkspaceRasterPreparation).mockResolvedValue({
    ...job,
    status: "failed",
    events: [
      {
        protocol: "earth-stories/conversion/v1",
        requestId: "job",
        type: "failure",
        status: "failed",
        code: "runtime-error",
        message: "Disk full",
        retryable: true,
        details: {},
      },
    ],
  });
  vi.mocked(actOnConversionJob).mockResolvedValue(job);
  vi.mocked(getConversionJob).mockImplementation(() => new Promise(() => {}));
  const done = show();
  expect(await screen.findByRole("alert")).toHaveProperty(
    "textContent",
    "Disk full",
  );
  await userEvent.click(
    screen.getByRole("button", { name: "Retry preparation" }),
  );
  expect(actOnConversionJob).toHaveBeenCalledWith("job", "retry");
  expect(done).not.toHaveBeenCalled();
});

it("offers the original after cancellation and reports a recoverable fallback error", async () => {
  vi.mocked(startWorkspaceRasterPreparation).mockResolvedValue({
    ...job,
    status: "cancelled",
  });
  vi.mocked(useOriginalWorkspaceRaster)
    .mockRejectedValueOnce(Error("Still stopping"))
    .mockResolvedValueOnce(source);
  const done = show();
  await userEvent.click(
    await screen.findByRole("button", { name: "Use original as-is" }),
  );
  expect(await screen.findByRole("alert")).toHaveProperty(
    "textContent",
    "Still stopping",
  );
  expect(done).not.toHaveBeenCalled();
  await userEvent.click(
    screen.getByRole("button", { name: "Use original as-is" }),
  );
  await waitFor(() => expect(done).toHaveBeenCalledWith(source));
});

it("shows the worker's validation stage before completion", async () => {
  vi.mocked(startWorkspaceRasterPreparation).mockResolvedValue({
    ...job,
    events: [
      {
        protocol: "earth-stories/conversion/v1",
        requestId: "job",
        type: "progress",
        stage: "verifying",
        completed: 0,
        total: 1,
        unit: "steps",
        message: "Validating Cloud Optimized GeoTIFF structure",
      },
    ],
  });
  vi.mocked(getConversionJob).mockImplementation(() => new Promise(() => {}));
  const done = show();
  await screen.findByText("Validating COG structure");
  expect(
    screen
      .getByText("Validate COG")
      .closest("li")
      ?.getAttribute("aria-current"),
  ).toBe("step");
  expect(screen.queryByRole("button", { name: "Open map" })).toBeNull();
  expect(done).not.toHaveBeenCalled();
});

it("does not offer a raw ZIP as a fallback map after conversion fails", async () => {
  vi.mocked(startWorkspaceRasterPreparation).mockResolvedValue({
    ...job,
    status: "failed",
  });
  render(
    <EarthStoriesProvider>
      <WorkspaceRasterPreparation
        source={projectSourceSchema.parse({
          ...source,
          kind: "pmtiles",
          tileType: "vector",
          locator: `workspace-data/${source.id}/data.zip`,
        })}
        openRequest={1}
        onPrepared={vi.fn()}
      />
    </EarthStoriesProvider>,
  );
  await screen.findByRole("button", { name: "Retry preparation" });
  expect(
    screen.getByText("Convert to PMTiles", { selector: "span" }),
  ).toBeTruthy();
  expect(
    screen.queryByRole("button", { name: "Use original as-is" }),
  ).toBeNull();
});

it("does not restart a failed request when queue details are closed or reopened", async () => {
  vi.mocked(startWorkspaceRasterPreparation).mockRejectedValue(
    new Error("Service unavailable"),
  );
  const props = { source, onPrepared: vi.fn() };
  const view = render(
    <EarthStoriesProvider>
      <WorkspaceRasterPreparation {...props} openRequest={1} />
    </EarthStoriesProvider>,
  );
  await screen.findByText("Service unavailable");
  view.rerender(
    <EarthStoriesProvider>
      <WorkspaceRasterPreparation {...props} openRequest={0} />
    </EarthStoriesProvider>,
  );
  view.rerender(
    <EarthStoriesProvider>
      <WorkspaceRasterPreparation {...props} openRequest={1} />
    </EarthStoriesProvider>,
  );
  await screen.findByRole("button", { name: "Retry preparation" });
  expect(startWorkspaceRasterPreparation).toHaveBeenCalledTimes(1);
});
