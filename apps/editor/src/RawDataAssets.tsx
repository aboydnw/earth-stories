import { ActionButton } from "@earth-stories/ui";
import type { Dispatch, SetStateAction } from "react";
import type {
  StoryProject,
  ProjectDataAsset,
} from "@earth-stories/story-schema";
import type { ConversionJobSnapshot } from "./api";
export interface MultidimChoice {
  variable: string;
  selection: Record<string, number>;
}
export function RawDataAssets({
  project,
  dataSearch,
  conversionJobs,
  multidimChoices,
  setMultidimChoices,
  onRun,
  onRetry,
  onReview,
}: {
  project: StoryProject;
  dataSearch: string;
  conversionJobs: Record<string, ConversionJobSnapshot>;
  multidimChoices: Record<string, MultidimChoice>;
  setMultidimChoices: Dispatch<SetStateAction<Record<string, MultidimChoice>>>;
  onRun: (asset: ProjectDataAsset, operation: "inspect" | "prepare") => void;
  onRetry: (asset: ProjectDataAsset, job: ConversionJobSnapshot) => void;
  onReview: (jobId: string) => void;
}) {
  return project.dataAssets.length ? (
    <div className="project-data-list project-data-list--raw">
      {project.dataAssets
        .filter(
          (asset) =>
            !project.sources.some(
              (source) =>
                source.id === asset.preparedSourceId ||
                ("path" in source && source.path === asset.path) ||
                ("locator" in source && source.locator === asset.path),
            ),
        )
        .filter((asset) =>
          asset.label.toLowerCase().includes(dataSearch.toLowerCase()),
        )
        .map((asset) => {
          const job = conversionJobs[asset.id];
          const progress = job
            ? [...job.events]
                .reverse()
                .find((event) => event.type === "progress")
            : undefined;
          const inspection = job
            ? [...job.events].reverse().find((event) => event.type === "result")
            : undefined;
          const detectedColumns =
            inspection?.type === "result" &&
            Array.isArray(inspection.output.columns)
              ? inspection.output.columns
                  .filter(
                    (column): column is string => typeof column === "string",
                  )
                  .join(", ")
              : "";
          const multidimVariables =
            inspection?.type === "result" &&
            Array.isArray(inspection.output.variables)
              ? inspection.output.variables.flatMap((variable) => {
                  if (!variable || typeof variable !== "object") return [];
                  const candidate = variable as {
                    name?: unknown;
                    dimensions?: unknown;
                    shape?: unknown;
                  };
                  return typeof candidate.name === "string" &&
                    Array.isArray(candidate.dimensions) &&
                    candidate.dimensions.every(
                      (dimension) => typeof dimension === "string",
                    ) &&
                    Array.isArray(candidate.shape) &&
                    candidate.shape.every((size) => typeof size === "number")
                    ? [
                        {
                          name: candidate.name,
                          dimensions: candidate.dimensions as string[],
                          shape: candidate.shape as number[],
                        },
                      ]
                    : [];
                })
              : [];
          const multidimChoice = multidimChoices[asset.id];
          const selectedVariable =
            multidimVariables.find(
              (variable) => variable.name === multidimChoice?.variable,
            ) ?? multidimVariables[0];
          const spatialDimensions = selectedVariable
            ? selectedVariable.dimensions.filter((dimension) =>
                [
                  "x",
                  "y",
                  "lon",
                  "lat",
                  "longitude",
                  "latitude",
                  "easting",
                  "northing",
                ].includes(dimension.toLowerCase()),
              )
            : [];
          const sliceDimensions = selectedVariable
            ? selectedVariable.dimensions.filter((dimension, index) =>
                spatialDimensions.length >= 2
                  ? !spatialDimensions.includes(dimension)
                  : index < selectedVariable.dimensions.length - 2,
              )
            : [];
          const isMultidim =
            asset.format === "netcdf" || asset.format === "hdf5";
          return (
            <article
              key={asset.id}
              className={
                isMultidim && multidimVariables.length
                  ? "project-data-item project-data-item--configurable"
                  : "project-data-item"
              }
            >
              <div>
                <span>{asset.format} · source file</span>
                <strong>{asset.label}</strong>
                <small>
                  {asset.preparedSourceId
                    ? "Prepared and ready to use"
                    : progress?.type === "progress"
                      ? progress.message
                      : detectedColumns
                        ? `Columns: ${detectedColumns}`
                        : "Stored in this project"}
                </small>
              </div>
              <div className="project-data-item__actions">
                <ActionButton
                  size="sm"
                  variant="surface"
                  type="button"
                  disabled={
                    job?.status === "queued" ||
                    job?.status === "running" ||
                    job?.status === "awaiting-approval"
                  }
                  onClick={() => onRun(asset, "inspect")}
                >
                  Inspect
                </ActionButton>
                {!asset.preparedSourceId ? (
                  <ActionButton
                    size="sm"
                    variant="surface"
                    type="button"
                    disabled={
                      job?.status === "queued" ||
                      job?.status === "running" ||
                      job?.status === "awaiting-approval"
                    }
                    onClick={() => onRun(asset, "prepare")}
                  >
                    Prepare
                  </ActionButton>
                ) : null}
                {job?.status === "awaiting-approval" && (
                  <ActionButton
                    size="sm"
                    variant="surface"
                    type="button"
                    onClick={() => onReview(job.id)}
                  >
                    Review tool installation
                  </ActionButton>
                )}
                {job?.status === "failed" || job?.status === "cancelled" ? (
                  <ActionButton
                    size="sm"
                    variant="surface"
                    type="button"
                    onClick={() => {
                      onRetry(asset, job);
                    }}
                  >
                    Retry tool installation
                  </ActionButton>
                ) : null}
              </div>
              {isMultidim && multidimVariables.length ? (
                <div className="multidim-controls">
                  <label>
                    Variable
                    <select
                      value={selectedVariable?.name ?? ""}
                      onChange={(event) =>
                        setMultidimChoices((current) => ({
                          ...current,
                          [asset.id]: {
                            variable: event.target.value,
                            selection: {},
                          },
                        }))
                      }
                    >
                      {multidimVariables.map((variable) => (
                        <option key={variable.name} value={variable.name}>
                          {variable.name} ({variable.dimensions.join(" × ")})
                        </option>
                      ))}
                    </select>
                  </label>
                  {sliceDimensions.map((dimension) => {
                    const dimensionIndex =
                      selectedVariable.dimensions.indexOf(dimension);
                    const maximum = selectedVariable.shape[dimensionIndex] - 1;
                    return (
                      <label key={dimension}>
                        {dimension} index
                        <input
                          type="number"
                          min={0}
                          max={maximum}
                          value={multidimChoice?.selection[dimension] ?? 0}
                          onChange={(event) =>
                            setMultidimChoices((current) => ({
                              ...current,
                              [asset.id]: {
                                variable: selectedVariable.name,
                                selection: {
                                  ...(current[asset.id]?.selection ?? {}),
                                  [dimension]: Math.max(
                                    0,
                                    Math.min(
                                      maximum,
                                      Number(event.target.value),
                                    ),
                                  ),
                                },
                              },
                            }))
                          }
                        />
                        <small>0–{maximum}</small>
                      </label>
                    );
                  })}
                </div>
              ) : null}
            </article>
          );
        })}
    </div>
  ) : null;
}
