import { stat } from "node:fs/promises";
import type { Stats } from "node:fs";
import { basename, extname, relative, resolve } from "node:path";
import {
  CONVERSION_PROTOCOL_VERSION,
  categoricalPresentation,
  sourcePresentationSchema,
  conversionCapabilitySchema,
  conversionOperationSchema,
  type ConversionJobEvent,
} from "@earth-stories/story-schema";
import {
  WorkspaceDataStore,
  WorkspaceImports,
  type ProjectStore,
} from "@earth-stories/project-store";
import { ConversionRuntime } from "./conversion-runtime.js";

export type ConversionJobStatus =
  | "queued"
  | "awaiting-approval"
  | "running"
  | "succeeded"
  | "failed"
  | "cancelled";

export interface ConversionJobSnapshot {
  id: string;
  projectId: string;
  status: ConversionJobStatus;
  events: ConversionJobEvent[];
  createdAt: string;
  updatedAt: string;
}

export interface ConversionJobsDependencies {
  stat(path: string): Promise<Stats>;
}

const outputExtension = (capability: string, target?: unknown): string => {
  if (capability === "raster") return ".cog.tif";
  if (capability === "multidim") return ".cog.tif";
  if (capability === "pointcloud") return ".copc.laz";
  if (capability === "vector" && target === "trajectory") return ".trips.json";
  if (capability === "vector" && target === "pmtiles") return ".pmtiles";
  return ".parquet";
};

export class ConversionJobs {
  readonly #jobs = new Map<string, ConversionJobSnapshot>();
  readonly #controllers = new Map<string, AbortController>();
  readonly #requests = new Map<string, Record<string, unknown>>();
  readonly #workspaceSources = new Map<string, string>();
  readonly #idleWaiters = new Set<() => void>();
  readonly #runtime: ConversionRuntime;
  readonly #store: ProjectStore;
  readonly #stat: (path: string) => Promise<Stats>;
  readonly #discardingSources = new Set<string>();
  readonly #settledWaiters = new Map<string, Set<() => void>>();
  readonly #approvalWaits = new Map<
    string,
    (approval: Promise<void>) => Promise<void>
  >();
  #accepting = true;
  #executionTail: Promise<void> = Promise.resolve();

  constructor(
    store: ProjectStore,
    runtime: ConversionRuntime,
    dependencies: Partial<ConversionJobsDependencies> = {},
  ) {
    this.#store = store;
    this.#runtime = runtime;
    this.#stat = dependencies.stat ?? stat;
  }

  get(id: string): ConversionJobSnapshot | null {
    return this.#jobs.get(id) ?? null;
  }

  acknowledge(id: string): boolean {
    const snapshot = this.#jobs.get(id);
    if (!snapshot || snapshot.status !== "awaiting-approval") return false;
    const accepted = this.#runtime.acknowledgeProvisioning(id);
    if (accepted) {
      snapshot.status = "running";
      snapshot.updatedAt = new Date().toISOString();
    }
    return accepted;
  }

  cancel(id: string): boolean {
    const controller = this.#controllers.get(id);
    const snapshot = this.#jobs.get(id);
    if (
      !controller ||
      !snapshot ||
      !["queued", "running", "awaiting-approval"].includes(snapshot.status)
    )
      return false;
    snapshot.status = "cancelled";
    snapshot.updatedAt = new Date().toISOString();
    controller.abort();
    return true;
  }

  retry(id: string): ConversionJobSnapshot | null {
    const snapshot = this.#jobs.get(id);
    const request = this.#requests.get(id);
    if (
      !this.#accepting ||
      this.#discardingSources.has(this.#workspaceSources.get(id) ?? "") ||
      !snapshot ||
      !request ||
      (snapshot.status !== "failed" && snapshot.status !== "cancelled") ||
      this.#controllers.has(id)
    )
      return null;
    snapshot.status = "queued";
    snapshot.events = [];
    snapshot.updatedAt = new Date().toISOString();
    const controller = new AbortController();
    this.#controllers.set(id, controller);
    void this.#run(snapshot, request, controller);
    return snapshot;
  }

  activity(): number {
    return this.#controllers.size;
  }

  refuseNewJobs(): void {
    this.#accepting = false;
  }

  cancelRunning(): void {
    for (const controller of this.#controllers.values()) controller.abort();
  }

  async forceTerminate(): Promise<void> {
    await this.#runtime.forceTerminate();
    await this.whenIdle();
  }

  whenIdle(): Promise<void> {
    if (this.#controllers.size === 0) return Promise.resolve();
    return new Promise((resolveIdle) => this.#idleWaiters.add(resolveIdle));
  }

  async discardWorkspaceSource(sourceId: string): Promise<void> {
    this.#discardingSources.add(sourceId);
    const waits: Promise<void>[] = [];
    for (const [id, source] of this.#workspaceSources) {
      if (source !== sourceId || !this.#controllers.has(id)) continue;
      waits.push(
        new Promise<void>((resolve) => {
          const waiters = this.#settledWaiters.get(id) ?? new Set();
          waiters.add(resolve);
          this.#settledWaiters.set(id, waiters);
        }),
      );
      this.cancel(id);
    }
    await Promise.all(waits);
  }

  workspaceJob(sourceId: string): ConversionJobSnapshot | null {
    const entries = [...this.#workspaceSources.entries()].reverse();
    const match = entries.find(([, source]) => source === sourceId);
    return match ? (this.#jobs.get(match[0]) ?? null) : null;
  }

  async createWorkspacePreparation(
    sourceId: string,
  ): Promise<ConversionJobSnapshot> {
    if (!this.#accepting)
      throw new Error(
        "The local service is shutting down and cannot start new jobs.",
      );
    const source = await new WorkspaceDataStore(this.#store.root).read(
      sourceId,
    );
    if (
      !("locator" in source) ||
      !source.locator.startsWith(`workspace-data/${sourceId}/`) ||
      !(
        source.kind === "cog" ||
        (source.kind === "pmtiles" &&
          /\/(data\.zip|prepared\.pmtiles)$/.test(source.locator))
      )
    )
      throw new Error(
        "Choose an uploaded workspace TIFF or zipped shapefile to prepare.",
      );
    if (!this.#accepting)
      throw new Error(
        "The local service is shutting down and cannot start new jobs.",
      );
    if (this.#discardingSources.has(sourceId))
      throw Error("This upload is being removed.");
    // Repeated clicks/reconnecting clients reattach to the same active preparation.
    for (const [id, existing] of this.#workspaceSources) {
      if (
        existing === sourceId &&
        (this.#controllers.has(id) ||
          ["failed", "cancelled"].includes(this.#jobs.get(id)!.status))
      )
        return this.#jobs.get(id)!;
    }
    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    const snapshot: ConversionJobSnapshot = {
      id,
      projectId: `workspace:${sourceId}`,
      status: "queued",
      events: [],
      createdAt: now,
      updatedAt: now,
    };
    this.#jobs.set(id, snapshot);
    this.#workspaceSources.set(id, sourceId);
    this.#requests.set(id, {});
    const controller = new AbortController();
    this.#controllers.set(id, controller);
    void this.#run(snapshot, {}, controller);
    return snapshot;
  }

  async createWorkspaceImport(
    id: string,
    operation: "inspect" | "prepare",
    options?: unknown,
  ): Promise<ConversionJobSnapshot> {
    if (!this.#accepting) throw Error("The service is shutting down.");
    const imports = new WorkspaceImports(this.#store.root);
    await imports.read(id);
    const existing = this.workspaceJob(id);
    if (existing && this.#controllers.has(existing.id)) return existing;
    if (operation === "prepare" && options !== undefined)
      await imports.configure(id, options);
    if (this.#discardingSources.has(id))
      throw Error("This upload is being removed.");
    const jobId = crypto.randomUUID();
    const now = new Date().toISOString();
    const snapshot: ConversionJobSnapshot = {
      id: jobId,
      projectId: `workspace:${id}`,
      status: "queued",
      events: [],
      createdAt: now,
      updatedAt: now,
    };
    this.#jobs.set(jobId, snapshot);
    this.#workspaceSources.set(jobId, id);
    const request = { workspaceImport: true, operation };
    this.#requests.set(jobId, request);
    const controller = new AbortController();
    this.#controllers.set(jobId, controller);
    void this.#run(snapshot, request, controller);
    return snapshot;
  }

  async #runWorkspaceImport(
    snapshot: ConversionJobSnapshot,
    id: string,
    operation: unknown,
    signal: AbortSignal,
  ) {
    const imports = new WorkspaceImports(this.#store.root);
    const item = await imports.read(id);
    const options = item.options;
    const capability = ["nc", "nc4", "netcdf", "h5", "hdf5"].includes(
      item.format,
    )
      ? "multidim"
      : ["las", "laz"].includes(item.format)
        ? "pointcloud"
        : "raster";
    let result: Extract<ConversionJobEvent, { type: "result" }> | undefined;
    const execute = async (input: string, output?: string) => {
      await this.#runtime.execute(
        {
          protocol: CONVERSION_PROTOCOL_VERSION,
          requestId: snapshot.id,
          projectId: snapshot.projectId,
          operation,
          capability,
          input: {
            path: input,
            filename: item.label,
            sizeBytes: item.sizeBytes,
            mediaType: null,
          },
          options: {
            workspaceImport: true,
            configuration: options,
            ...(output ? { outputPath: output } : {}),
          },
        },
        (event) => {
          if (signal.aborted) return;
          if (event.type === "result") {
            result = event;
            return;
          }
          if (event.type === "failure") throw Error(event.message);
          snapshot.events.push(event);
          snapshot.status =
            event.type === "provisioning-disclosure"
              ? "awaiting-approval"
              : "running";
          snapshot.updatedAt = new Date().toISOString();
        },
        signal,
        this.#approvalWaits.get(snapshot.id),
      );
      signal.throwIfAborted();
      if (!result) throw Error("The worker returned no verified result.");
    };
    if (operation === "inspect") {
      await execute((await imports.original(id)).path);
      const inspected = await imports.inspect(id, result!.output);
      const layers = inspected.inspection!.layers;
      if (
        ["geojson", "json", "fgb"].includes(item.format) &&
        layers.length === 1 &&
        layers[0].kind === "vector" &&
        layers[0].crs &&
        !inspected.inspection!.warnings.length
      ) {
        await imports.configure(id, { kind: "vector", layer: layers[0].name });
        await this.#runWorkspaceImport(snapshot, id, "prepare", signal);
        return;
      }
      if (inspected.inspection!.copc) {
        await imports.configure(id, { kind: "pointcloud" });
        await this.#runWorkspaceImport(snapshot, id, "prepare", signal);
        return;
      }
      snapshot.events.push({ ...result!, output: { import: inspected } });
    } else {
      if (!options) throw Error("Configure this dataset before preparing it.");
      const target =
        options.kind === "table-only"
          ? "csv"
          : options.kind === "array" || options.kind === "raster-table"
            ? "cog"
            : options.kind === "pointcloud"
              ? "copc"
              : options.kind === "gpx" && options.mode === "timed"
                ? "trajectory"
                : "pmtiles";
      const source = await imports.prepare(
        id,
        target,
        async (input, output) => {
          await execute(input, output);
          if (result!.output.path !== output)
            throw Error("Unexpected conversion output.");
          return `Prepared ${item.format} as ${target}; selection: ${JSON.stringify(options)}. Original preserved. Tools: ${result!.tools.map((tool) => `${tool.name} ${tool.version}`).join(", ")}. ${[...(item.inspection?.warnings ?? []), ...result!.warnings].join(" ")}`;
        },
        signal,
      );
      snapshot.events.push({
        protocol: CONVERSION_PROTOCOL_VERSION,
        requestId: snapshot.id,
        type: "result",
        status: "succeeded",
        tools: result?.tools ?? [],
        warnings: result?.warnings ?? [],
        output: { source },
      });
    }
    snapshot.status = "succeeded";
  }

  createWorkspaceRaster(sourceId: string) {
    return this.createWorkspacePreparation(sourceId);
  }

  async #prepareWorkspaceRaster(
    snapshot: ConversionJobSnapshot,
    sourceId: string,
    signal: AbortSignal,
  ): Promise<void> {
    const library = new WorkspaceDataStore(this.#store.root);
    let completed: Extract<ConversionJobEvent, { type: "result" }> | undefined;
    const source = await library.prepareMapCopy(
      sourceId,
      async (input, output) => {
        const vector = input.endsWith(".zip");
        await this.#runtime.execute(
          {
            protocol: CONVERSION_PROTOCOL_VERSION,
            requestId: snapshot.id,
            projectId: snapshot.projectId,
            operation: "prepare",
            capability: vector ? "vector" : "raster",
            input: {
              path: input,
              filename: basename(input),
              sizeBytes: (await this.#stat(input)).size,
              mediaType: null,
            },
            options: vector
              ? { outputPath: output, target: "pmtiles" }
              : { outputPath: output, optimizeIfNeeded: true },
          },
          (event) => {
            if (signal.aborted) return;
            if (event.type === "result") {
              completed = event;
              return;
            }
            if (event.type === "failure") throw new Error(event.message);
            snapshot.events.push(event);
            snapshot.updatedAt = new Date().toISOString();
            snapshot.status =
              event.type === "provisioning-disclosure"
                ? "awaiting-approval"
                : "running";
          },
          signal,
          this.#approvalWaits.get(snapshot.id),
        );
        signal.throwIfAborted();
        if (!completed || completed.output.path !== output)
          throw new Error(
            "The conversion worker did not return the expected verified output.",
          );
        // Embedded palettes already render natively; do not quantize their class indices.
        const categorical =
          vector || completed.output.hasColorTable
            ? null
            : categoricalPresentation(completed.output);
        return {
          presentation: categorical
            ? sourcePresentationSchema.parse(categorical)
            : undefined,
          transformation: vector
            ? `Converted the zipped shapefile to PMTiles (zoom levels 0–14) using ${completed.tools.map((tool) => `${tool.name} ${tool.version}`).join(", ")}.`
            : `Prepared a compressed, tiled COG with nearest-neighbor overviews using ${completed.tools.map((tool) => `${tool.name} ${tool.version}`).join(", ")}.`,
        };
      },
      signal,
    );
    // Atomic publication is the commit point: cancellation cannot undo this copy.
    snapshot.events.push({
      protocol: CONVERSION_PROTOCOL_VERSION,
      requestId: snapshot.id,
      type: "result",
      status: "succeeded",
      output: { source },
      tools: completed?.tools ?? [],
      warnings: completed?.warnings ?? [],
    });
    snapshot.status = "succeeded";
  }

  async create(
    projectId: string,
    input: {
      operation?: unknown;
      capability?: unknown;
      assetPath?: unknown;
      options?: unknown;
    },
  ): Promise<ConversionJobSnapshot> {
    if (!this.#accepting)
      throw new Error(
        "The local service is shutting down and cannot start new jobs.",
      );
    await this.#store.read(projectId);
    if (!this.#accepting)
      throw new Error(
        "The local service is shutting down and cannot start new jobs.",
      );
    const operation = conversionOperationSchema.parse(input.operation);
    const capability = conversionCapabilitySchema.parse(input.capability);
    if (typeof input.assetPath !== "string" || !input.assetPath)
      throw new Error("Choose a project asset to convert");
    const absoluteInput = this.#store.assetPath(projectId, input.assetPath);
    const inputInfo = await this.#stat(absoluteInput);
    if (!this.#accepting)
      throw new Error(
        "The local service is shutting down and cannot start new jobs.",
      );
    if (!inputInfo.isFile()) throw new Error("Conversion input is not a file");
    const options =
      input.options && typeof input.options === "object"
        ? { ...(input.options as Record<string, unknown>) }
        : {};
    if (operation === "prepare") {
      const stem = basename(input.assetPath, extname(input.assetPath));
      const filename = `${stem}${outputExtension(capability, options.target)}`;
      options.outputPath = this.#store.assetPath(
        projectId,
        `assets/prepared/${filename}`,
      );
      options.runtimeDirectory = this.#store.assetPath(
        projectId,
        ".earth-stories/conversion-runtime",
      );
    } else {
      delete options.outputPath;
      delete options.runtimeDirectory;
    }

    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    const snapshot: ConversionJobSnapshot = {
      id,
      projectId,
      status: "queued",
      events: [],
      createdAt: now,
      updatedAt: now,
    };
    this.#jobs.set(id, snapshot);
    const controller = new AbortController();
    this.#controllers.set(id, controller);
    const request = {
      protocol: CONVERSION_PROTOCOL_VERSION,
      requestId: id,
      projectId,
      operation,
      capability,
      input: {
        path: resolve(absoluteInput),
        filename: basename(input.assetPath),
        sizeBytes: inputInfo.size,
        mediaType: null,
      },
      options,
    };
    this.#requests.set(id, request);
    void this.#run(snapshot, request, controller);
    return snapshot;
  }

  async #run(
    snapshot: ConversionJobSnapshot,
    request: Record<string, unknown>,
    controller: AbortController,
  ): Promise<void> {
    // Only active execution owns the slot; human approval never blocks the queue.
    let releaseSlot: (() => void) | undefined;
    const acquireSlot = async () => {
      const previous = this.#executionTail;
      let release!: () => void;
      this.#executionTail = new Promise<void>((resolve) => {
        release = resolve;
      });
      let stopWaiting!: () => void;
      const aborted = new Promise<void>((resolve) => {
        stopWaiting = resolve;
      });
      controller.signal.addEventListener("abort", stopWaiting, { once: true });
      if (controller.signal.aborted) stopWaiting();
      try {
        await Promise.race([previous, aborted]);
        controller.signal.throwIfAborted();
        releaseSlot = release;
        snapshot.status = "running";
        snapshot.updatedAt = new Date().toISOString();
      } catch (cause) {
        // Cancel a queued reservation without letting its successors overtake.
        void previous.then(release);
        throw cause;
      } finally {
        controller.signal.removeEventListener("abort", stopWaiting);
      }
    };
    this.#approvalWaits.set(snapshot.id, async (approval) => {
      releaseSlot?.();
      releaseSlot = undefined;
      await approval;
      controller.signal.throwIfAborted();
      snapshot.status = "queued";
      snapshot.updatedAt = new Date().toISOString();
      await acquireSlot();
    });
    try {
      await acquireSlot();
      const workspaceSource = this.#workspaceSources.get(snapshot.id);
      if (workspaceSource && request.workspaceImport) {
        await this.#runWorkspaceImport(
          snapshot,
          workspaceSource,
          request.operation,
          controller.signal,
        );
        return;
      }
      if (workspaceSource) {
        await this.#prepareWorkspaceRaster(
          snapshot,
          workspaceSource,
          controller.signal,
        );
        return;
      }
      await this.#runtime.execute(
        request,
        (event) => {
          if (controller.signal.aborted) return;
          const publicEvent =
            event.type === "result" && typeof event.output.path === "string"
              ? {
                  ...event,
                  output: {
                    ...event.output,
                    path: relative(
                      this.#store.projectPath(snapshot.projectId),
                      event.output.path,
                    ).replaceAll("\\", "/"),
                  },
                }
              : event;
          snapshot.events.push(publicEvent);
          snapshot.updatedAt = new Date().toISOString();
          if (event.type === "provisioning-disclosure")
            snapshot.status = "awaiting-approval";
          if (event.type === "progress") snapshot.status = "running";
          if (event.type === "result") snapshot.status = "succeeded";
          if (event.type === "failure")
            snapshot.status =
              event.status === "cancelled" ? "cancelled" : "failed";
        },
        controller.signal,
        this.#approvalWaits.get(snapshot.id),
      );
      if (controller.signal.aborted) snapshot.status = "cancelled";
      else if (snapshot.status === "running") snapshot.status = "succeeded";
    } catch (cause) {
      const cancelled = controller.signal.aborted;
      snapshot.status = cancelled ? "cancelled" : "failed";
      snapshot.events.push({
        protocol: CONVERSION_PROTOCOL_VERSION,
        requestId: snapshot.id,
        type: "failure",
        status: cancelled ? "cancelled" : "failed",
        code: cancelled ? "provisioning-cancelled" : "runtime-error",
        message: cancelled
          ? "Dataset preparation was cancelled. You can retry this conversion."
          : cause instanceof Error
            ? cause.message
            : "Conversion runtime failed",
        retryable: true,
        details: {},
      });
    } finally {
      snapshot.updatedAt = new Date().toISOString();
      this.#controllers.delete(snapshot.id);
      releaseSlot?.();
      this.#approvalWaits.delete(snapshot.id);
      for (const settled of this.#settledWaiters.get(snapshot.id) ?? [])
        settled();
      this.#settledWaiters.delete(snapshot.id);
      if (this.#controllers.size === 0) {
        for (const resolveIdle of this.#idleWaiters) resolveIdle();
        this.#idleWaiters.clear();
      }
    }
  }
}
