import {
  datasetImportSchema,
  type DatasetImportOptions,
} from "@earth-stories/story-schema";
import type {
  ArtworkRevisionSummary,
  ArtworkRestore,
  ArtworkTarget,
} from "@earth-stories/story-schema";
import type {
  StoryBrief,
  GenerationJob,
  PublicationManifest,
} from "@earth-stories/story-schema";
import {
  projectSourceSchema,
  type ProjectSource,
  conversionJobEventSchema,
  storyProjectSchema,
  type ConversionCapability,
  type ConversionJobEvent,
  type ConversionOperation,
  type StoryProject,
} from "@earth-stories/story-schema";
import type { ReadinessArea } from "@earth-stories/publisher/readiness";

export interface ProjectSummary {
  id: string;
  title: string;
  description: string;
  updated: string;
  chapterCount: number;
  isExample: boolean;
  invalidReason?: string;
}

export interface ImportedAsset {
  path: string;
  filename: string;
  sizeBytes: number;
}
export interface PreflightIssue {
  id: string;
  area: ReadinessArea;
  severity: "error" | "warning" | "info";
  message: string;
  resolution?: string;
  resourceId?: string;
  chapterId?: string;
}
export interface PublicationPreflight {
  ready: boolean;
  projectId: string;
  buildId: string | null;
  estimatedIncludedBytes: number;
  requiredDownloadBytes: number;
  unknownDownloadSizes: number;
  availableDiskBytes: number | null;
  needsBuildInternet: boolean;
  needsRuntimeInternet: boolean;
  includedAssets: number;
  connectedAssets: number;
  profile: "connected" | "portable" | "custom" | "offline";
  issues: PreflightIssue[];
}
export type ExportFormat = "zip" | "folder" | "archive" | "embed";
export interface ExampleConnection {
  id: string;
  title: string;
  description: string;
  kind:
    "cog" | "pmtiles" | "geoparquet" | "xyz" | "zarr" | "trajectory" | "copc";
  locator: string;
  tileType?: "raster" | "vector";
  attribution: string;
  config?: Record<string, unknown>;
  camera: {
    center: [number, number];
    zoom: number;
    bearing: number;
    pitch: number;
  };
}
export interface ExampleCatalog {
  stories: Array<{
    id: string;
    title: string;
    description: string;
    chapterCount: number;
    formats: string[];
    authoringConnectivity: "local" | "network-required";
  }>;
  connections: ExampleConnection[];
}

export interface ConversionJobSnapshot {
  id: string;
  projectId: string;
  status:
    | "queued"
    | "awaiting-approval"
    | "running"
    | "succeeded"
    | "failed"
    | "cancelled";
  events: ConversionJobEvent[];
  createdAt: string;
  updatedAt: string;
}
export interface RemoteSourceDiscovery {
  url: string;
  kind:
    | "cog"
    | "pmtiles"
    | "geoparquet"
    | "xyz"
    | "zarr"
    | "trajectory"
    | "copc"
    | "unknown";
  contentType: string | null;
  sizeBytes: number | null;
  cors: boolean;
  byteRanges: boolean;
  reachable: boolean;
  issues: string[];
  details: {
    minZoom?: number;
    maxZoom?: number;
    sourceLayers?: string[];
    variables?: Array<{
      name: string;
      dimensions: string[];
      shape: number[];
      dataType?: string;
      attributes?: Record<string, unknown>;
    }>;
  };
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(path, init);
  } catch {
    throw new Error(
      "The local Earth Stories service is not responding. Return to the terminal, confirm yarn dev is still running, then retry.",
    );
  }
  let body: T | { error?: string } | null = null;
  try {
    body = (await response.json()) as T | { error?: string };
  } catch {
    if (response.ok)
      throw new Error("Earth Stories received an invalid response.");
  }
  if (!response.ok) {
    throw Object.assign(
      new Error(
        body !== null &&
          typeof body === "object" &&
          "error" in body &&
          typeof (body as { error?: unknown }).error === "string"
          ? (body as { error: string }).error
          : "Earth Stories could not complete that request",
      ),
      { status: response.status },
    );
  }
  return body as T;
}

export function getExamples(): Promise<ExampleCatalog> {
  return request("/api/examples");
}

export function discoverSource(
  url: string,
  kind?: "zarr",
): Promise<RemoteSourceDiscovery> {
  return request("/api/discover", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ url, ...(kind ? { kind } : {}) }),
  });
}

export async function createExampleStory(id: string): Promise<StoryProject> {
  return storyProjectSchema.parse(
    await request<unknown>(`/api/examples/stories/${encodeURIComponent(id)}`, {
      method: "POST",
    }),
  );
}

export function listProjects(): Promise<ProjectSummary[]> {
  return request("/api/projects");
}

export async function createProject(title: string): Promise<StoryProject> {
  const value = await request<unknown>("/api/projects", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ title }),
  });
  return storyProjectSchema.parse(value);
}

export async function openProject(id: string): Promise<StoryProject> {
  return storyProjectSchema.parse(
    await request<unknown>(`/api/projects/${encodeURIComponent(id)}`),
  );
}

export async function saveProject(
  project: StoryProject,
): Promise<StoryProject> {
  const value = await request<unknown>(
    `/api/projects/${encodeURIComponent(project.id)}`,
    {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(project),
    },
  );
  return storyProjectSchema.parse(value);
}

export async function deleteProject(id: string): Promise<void> {
  const response = await fetch(`/api/projects/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
  if (!response.ok) {
    const value = (await response.json()) as { error?: string };
    throw new Error(value.error ?? "Could not remove the story");
  }
}

export async function importAsset(
  projectId: string,
  file: File,
): Promise<ImportedAsset> {
  const response = await fetch(
    `/api/projects/${encodeURIComponent(projectId)}/assets?filename=${encodeURIComponent(file.name)}`,
    {
      method: "POST",
      headers: { "content-type": file.type || "application/octet-stream" },
      body: file,
    },
  );
  const value = (await response.json()) as ImportedAsset | { error?: string };
  if (!response.ok)
    throw new Error(
      "error" in value && value.error ? value.error : "Could not import asset",
    );
  return value as ImportedAsset;
}

function parseConversionJob(value: unknown): ConversionJobSnapshot {
  if (!value || typeof value !== "object")
    throw new Error("The conversion service returned an invalid job");
  const job = value as Omit<ConversionJobSnapshot, "events"> & {
    events?: unknown[];
  };
  return {
    ...job,
    events: (job.events ?? []).map((event) =>
      conversionJobEventSchema.parse(event),
    ),
  };
}

export async function startConversion(
  projectId: string,
  input: {
    operation: ConversionOperation;
    capability: ConversionCapability;
    assetPath: string;
    options?: Record<string, unknown>;
  },
): Promise<ConversionJobSnapshot> {
  return parseConversionJob(
    await request<unknown>(
      `/api/projects/${encodeURIComponent(projectId)}/conversions`,
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(input),
      },
    ),
  );
}

export async function useOriginalWorkspaceRaster(
  id: string,
): Promise<ProjectSource> {
  return projectSourceSchema.parse(
    await request<unknown>(
      `/api/data-library/${encodeURIComponent(id)}/use-original`,
      { method: "POST" },
    ),
  );
}

export async function startWorkspaceRasterPreparation(
  id: string,
): Promise<ConversionJobSnapshot> {
  return parseConversionJob(
    await request<unknown>(
      `/api/data-library/${encodeURIComponent(id)}/prepare`,
      { method: "POST" },
    ),
  );
}

export async function getConversionJob(
  id: string,
): Promise<ConversionJobSnapshot> {
  return parseConversionJob(
    await request<unknown>(`/api/conversion-jobs/${encodeURIComponent(id)}`),
  );
}

export async function actOnConversionJob(
  id: string,
  action: "acknowledge" | "cancel" | "retry",
): Promise<ConversionJobSnapshot> {
  return parseConversionJob(
    await request<unknown>(
      `/api/conversion-jobs/${encodeURIComponent(id)}/${action}`,
      { method: "POST" },
    ),
  );
}

export async function getPublicationPreflight(
  projectId: string,
): Promise<PublicationPreflight> {
  return request(
    `/api/projects/${encodeURIComponent(projectId)}/export/preflight`,
  );
}

export interface ShareLinkProblem {
  id: string;
  severity: "error" | "warning";
  message: string;
  resolution?: string;
}

export interface ShareLinkReport {
  url: string;
  reachable: boolean;
  title: string | null;
  description: string | null;
  imageUrl: string | null;
  imageBytes: number | null;
  problems: ShareLinkProblem[];
}

export async function uploadShareCard(
  projectId: string,
  image: string,
): Promise<{ bytes: number }> {
  return request(`/api/projects/${encodeURIComponent(projectId)}/share-card`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ image }),
  });
}

export function shareCardUrl(projectId: string, version = 0): string {
  const path = `/api/projects/${encodeURIComponent(projectId)}/share-card`;
  return version ? `${path}?v=${version}` : path;
}

export type PublishStage =
  | "signing-in"
  | "checking"
  | "building"
  | "preparing-repository"
  | "uploading"
  | "enabling-pages"
  | "waiting-for-site"
  | "verifying"
  | "done";

export interface PublishJobEvent {
  stage: PublishStage;
  severity: "info" | "warning";
  message: string;
  at: string;
}

export interface PublishRecord {
  repositoryId?: number;
  owner: string;
  repo: string;
  url: string;
  branch: string;
  buildId: string | null;
  publishedAt: string;
}

export interface PublishJob {
  id: string;
  projectId: string;
  status: "queued" | "running" | "succeeded" | "failed";
  stage: PublishStage;
  events: PublishJobEvent[];
  deviceCode: {
    verificationUri: string;
    userCode: string;
    expiresInSeconds: number;
  } | null;
  url: string | null;
  record: PublishRecord | null;
  error: string | null;
  createdAt: string;
  updatedAt: string;
}

export async function startPublish(
  projectId: string,
  options: {
    repo?: string;
    repositoryId?: number;
    reviewedRepository?: {
      login: string;
      id: number;
      installationId: number;
      owner: string;
      name: string;
    };
    mapSnapshots?: Record<string, string>;
  } = {},
): Promise<PublishJob> {
  return request(`/api/projects/${encodeURIComponent(projectId)}/publish`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(options),
  });
}

export async function getPublishJob(jobId: string): Promise<PublishJob> {
  return request(`/api/publish-jobs/${encodeURIComponent(jobId)}`);
}

export async function getPublishRecord(
  projectId: string,
): Promise<PublishRecord | null> {
  const body = await request<{ record: PublishRecord | null }>(
    `/api/projects/${encodeURIComponent(projectId)}/publish-record`,
  );
  return body.record;
}

export async function checkShareLink(url: string): Promise<ShareLinkReport> {
  return request("/api/share/link-health", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ url }),
  });
}

export async function exportProject(
  projectId: string,
  format: ExportFormat,
  options: {
    mapSnapshots?: Record<string, string>;
    publicationUrl?: string;
  } = {},
): Promise<{
  blob?: Blob;
  filename?: string;
  directory?: string;
  snippet?: string;
  buildId?: string;
}> {
  const response = await fetch(
    `/api/projects/${encodeURIComponent(projectId)}/export?format=${format}`,
    {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(options),
    },
  );
  if (!response.ok) {
    const value = (await response.json()) as { error?: string };
    throw new Error(value.error ?? "Could not export publication");
  }
  if (format === "zip" || format === "archive") {
    const disposition = response.headers.get("content-disposition") ?? "";
    return {
      blob: await response.blob(),
      filename:
        disposition.match(/filename="([^"]+)"/)?.[1] ??
        `${projectId}.${format === "zip" ? "zip" : "html"}`,
    };
  }
  return (await response.json()) as {
    directory?: string;
    snippet?: string;
    buildId?: string;
  };
}

export interface GitHubConnectionSnapshot {
  configured: boolean;
  status: "disconnected" | "connecting" | "connected" | "failed";
  login: string | null;
  authorizationUrl: string | null;
  installationUrl: string | null;
  error: string | null;
}

export interface GitHubRepository {
  id: number;
  installationId: number;
  owner: string;
  name: string;
  fullName: string;
}

export function getGitHubConnection(): Promise<GitHubConnectionSnapshot> {
  return request("/api/github/connection");
}
export function connectGitHub(): Promise<GitHubConnectionSnapshot> {
  return request("/api/github/connection", { method: "POST" });
}
export function disconnectGitHub(): Promise<GitHubConnectionSnapshot> {
  return request("/api/github/connection", { method: "DELETE" });
}
export function cancelGitHubConnection(): Promise<GitHubConnectionSnapshot> {
  return request("/api/github/connection/cancel", { method: "POST" });
}
export async function getGitHubRepositories(): Promise<GitHubRepository[]> {
  const result = await request<{ repositories: GitHubRepository[] }>(
    "/api/github/repositories",
  );
  return result.repositories;
}

export interface ReviewedGitHubRepository extends GitHubRepository {
  login: string;
}

export const generationStatus = () =>
  request<{
    configured: boolean;
    running: boolean;
    visualReview?: { available: boolean; reason?: string };
  }>("/api/generation/status");
export const startGeneration = (brief: StoryBrief) =>
  request<GenerationJob>("/api/generation/jobs", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(brief),
  });
export const enhanceStory = (
  projectId: string,
  brief: StoryBrief,
  maps: Record<string, string>,
  sourceUpdated: string,
) =>
  request<GenerationJob>("/api/generation/enhance", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ projectId, brief, maps, sourceUpdated }),
  });
export const getGeneration = (id: string) =>
  request<GenerationJob>(`/api/generation/jobs/${encodeURIComponent(id)}`);
export const getGenerationBrief = (id: string) =>
  request<StoryBrief>(`/api/generation/jobs/${encodeURIComponent(id)}/brief`);
export const generationPreview = (id: string) =>
  request<PublicationManifest>(
    `/api/generation/jobs/${encodeURIComponent(id)}/preview`,
  );
export const cancelGeneration = (id: string) =>
  request<GenerationJob>(
    `/api/generation/jobs/${encodeURIComponent(id)}/cancel`,
    { method: "POST" },
  );
export const retryGeneration = (id: string) =>
  request<GenerationJob>(
    `/api/generation/jobs/${encodeURIComponent(id)}/retry`,
    { method: "POST" },
  );
export const acceptGeneration = (
  id: string,
  options?: { expectedDigest: string; acknowledgeVisualFindings?: boolean },
) =>
  request<{ projectId: string; candidateDigest: string }>(
    `/api/generation/jobs/${encodeURIComponent(id)}/accept`,
    { method: "POST", ...(options ? { body: JSON.stringify(options) } : {}) },
  );
export const discardGeneration = (id: string) =>
  request<{ discarded: boolean }>(
    `/api/generation/jobs/${encodeURIComponent(id)}`,
    { method: "DELETE" },
  );

export const chatGPTStatus = () =>
  request<import("@earth-stories/story-schema").ChatGPTStatus>(
    "/api/generation/connection",
  );
export const chatGPTModels = () =>
  request<import("@earth-stories/story-schema").ChatGPTModel[]>(
    "/api/generation/models",
  );
export const connectChatGPT = (accountId?: string) =>
  request<{ url: string }>("/api/generation/connection", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ accountId }),
  });
export const cancelChatGPT = () =>
  request<import("@earth-stories/story-schema").ChatGPTStatus>(
    "/api/generation/connection/cancel",
    { method: "POST" },
  );
export const disconnectChatGPT = () =>
  request<import("@earth-stories/story-schema").ChatGPTStatus>(
    "/api/generation/connection",
    { method: "DELETE" },
  );

export async function listWorkspaceData() {
  const { z } = await import("zod");
  const { projectSourceSchema } = await import("@earth-stories/story-schema");
  return z
    .object({
      sources: projectSourceSchema.array(),
      imports: datasetImportSchema.array().optional(),
      pendingRasterIds: z.array(z.string()).optional(),
      pendingPreparationIds: z.array(z.string()).optional(),
      invalidEntries: z.object({ id: z.string(), reason: z.string() }).array(),
    })
    .parse(await request<unknown>("/api/data-library"));
}
export const createUploadBatch = () =>
  request<{ id: string }>("/api/data-upload-batches", { method: "POST" });
export const cancelUploadBatch = (id: string) =>
  request<{ removed: string[] }>(
    `/api/data-upload-batches/${encodeURIComponent(id)}/cancel`,
    { method: "POST" },
  );
export const finishUploadBatch = (id: string) =>
  request(`/api/data-upload-batches/${encodeURIComponent(id)}/finish`, {
    method: "POST",
  });

export async function deleteWorkspaceData(id: string): Promise<void> {
  await request(`/api/data-library/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
}
export { uploadDataset as uploadWorkspaceData } from "./uploadDataset";
export async function connectWorkspaceData(
  source: import("@earth-stories/story-schema").ProjectSource,
) {
  return request<import("@earth-stories/story-schema").ProjectSource>(
    "/api/data-library",
    {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(source),
    },
  );
}
export async function updateWorkspaceData(
  source: import("@earth-stories/story-schema").ProjectSource,
) {
  const { projectSourceSchema } = await import("@earth-stories/story-schema");
  return projectSourceSchema.parse(
    await request<unknown>(
      `/api/data-library/${encodeURIComponent(source.id)}`,
      {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(source),
      },
    ),
  );
}
export async function addWorkspaceDataToStory(
  datasetId: string,
  storyId: string,
) {
  return storyProjectSchema.parse(
    await request<unknown>(
      `/api/data-library/${encodeURIComponent(datasetId)}/stories/${encodeURIComponent(storyId)}`,
      { method: "POST" },
    ),
  );
}

export const prepareArtworkImage = (data: string) =>
  request<{
    data: string;
    thumbnail: string;
    width: number;
    height: number;
    hasTransparency: boolean;
  }>("/api/generation/artwork/image", {
    method: "POST",
    body: JSON.stringify({ data }),
  });

export const artworkRevisions = (id: string) =>
  request<ArtworkRevisionSummary[]>(
    `/api/projects/${encodeURIComponent(id)}/artwork-revisions`,
  );
export const restoreArtworkPreview = (
  id: string,
  revisionId: string,
  input: {
    expectedUpdated: string;
    target: ArtworkTarget;
    draft?: StoryProject;
  },
) =>
  request<ArtworkRestore>(
    `/api/projects/${encodeURIComponent(id)}/artwork-revisions/${encodeURIComponent(revisionId)}/restore-preview`,
    { method: "POST", body: JSON.stringify(input) },
  );
export const selectGenerationChanges = (
  id: string,
  input: { expectedDigest: string; selectedIds: string[] },
) =>
  request<GenerationJob>(
    `/api/generation/jobs/${encodeURIComponent(id)}/selection`,
    { method: "POST", body: JSON.stringify(input) },
  );
export const generationSource = (id: string) =>
  request<StoryProject>(
    `/api/generation/jobs/${encodeURIComponent(id)}/source`,
  );

export async function startWorkspaceImport(
  id: string,
  operation: "inspect" | "prepare",
  options?: DatasetImportOptions,
): Promise<ConversionJobSnapshot> {
  return parseConversionJob(
    await request<unknown>(
      `/api/data-library/${encodeURIComponent(id)}/import/${operation}`,
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        ...(options ? { body: JSON.stringify(options) } : {}),
      },
    ),
  );
}
