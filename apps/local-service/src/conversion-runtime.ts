import { access, readFile } from "node:fs/promises";
import { basename, join } from "node:path";
import {
  CAPABILITY_INSTALL_ESTIMATES,
  CONVERSION_PROTOCOL_VERSION,
  conversionJobEventSchema,
  conversionJobRequestSchema,
  type ConversionCapability,
  type ConversionJobEvent,
  type ConversionJobRequest,
} from "@earth-stories/story-schema";
import { ProcessTreeRunner } from "./process-tree.js";

export { CAPABILITY_INSTALL_ESTIMATES } from "@earth-stories/story-schema";

export type LockedCapabilityVersions = Record<
  ConversionCapability,
  readonly string[]
>;

const DISCLOSED_PACKAGES: Record<
  ConversionCapability,
  ReadonlyArray<readonly [packageName: string, displayName: string]>
> = {
  core: [
    ["python", "Python"],
    ["pydantic", "Pydantic"],
  ],
  vector: [
    ["duckdb", "DuckDB"],
    ["gdal", "GDAL"],
    ["pyarrow", "PyArrow"],
  ],
  raster: [
    ["gdal", "GDAL"],
    ["rasterio", "Rasterio"],
    ["rio-cogeo", "rio-cogeo"],
  ],
  multidim: [
    ["gdal", "GDAL"],
    ["xarray", "Xarray"],
    ["zarr", "Zarr"],
  ],
  pointcloud: [
    ["pdal", "PDAL"],
    ["python-pdal", "python-pdal"],
  ],
};

function lockPlatform(): string {
  if (process.platform === "win32") return "win-64";
  if (process.platform === "darwin")
    return process.arch === "arm64" ? "osx-arm64" : "osx-64";
  if (process.platform === "linux" && process.arch === "arm64")
    throw new Error(
      "Linux ARM64 is not supported because the packaged Pixi lock has no linux-aarch64 target.",
    );
  return "linux-64";
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function parseLockedCapabilityVersions(
  contents: string,
  platform = lockPlatform(),
): LockedCapabilityVersions {
  const found = Object.fromEntries(
    Object.keys(DISCLOSED_PACKAGES).map((capability) => [
      capability,
      new Map<string, string>(),
    ]),
  ) as Record<ConversionCapability, Map<string, string>>;
  let environment: ConversionCapability | null = null;
  let inPlatform = false;
  for (const line of contents.split(/\r?\n/)) {
    const environmentMatch = line.match(/^  ([a-z]+):$/);
    if (environmentMatch) {
      environment = conversionCapability(environmentMatch[1]);
      inPlatform = false;
      continue;
    }
    const platformMatch = line.match(/^      ([a-z0-9-]+):$/);
    if (platformMatch) {
      inPlatform = environment !== null && platformMatch[1] === platform;
      continue;
    }
    if (!environment || !inPlatform) continue;
    const urlMatch = line.match(/^      - conda: (https:\/\/\S+)$/);
    if (!urlMatch) continue;
    const filename = basename(new URL(urlMatch[1]).pathname);
    for (const [packageName] of DISCLOSED_PACKAGES[environment]) {
      const match = filename.match(
        new RegExp(
          `^${escapeRegex(packageName)}-([0-9][^-]*)-.+\\.(?:conda|tar\\.bz2)$`,
        ),
      );
      if (match) found[environment].set(packageName, match[1]);
    }
  }
  return Object.fromEntries(
    Object.entries(DISCLOSED_PACKAGES).map(([capability, packages]) => [
      capability,
      packages.map(([packageName, displayName]) => {
        const version =
          found[capability as ConversionCapability].get(packageName);
        if (!version)
          throw new Error(
            `pixi.lock does not pin ${packageName} for ${capability} on ${platform}.`,
          );
        return `${displayName} ${version}`;
      }),
    ]),
  ) as unknown as LockedCapabilityVersions;
}

function conversionCapability(value: string): ConversionCapability | null {
  return value in DISCLOSED_PACKAGES ? (value as ConversionCapability) : null;
}

export interface RuntimeCommand {
  executable: string;
  args: string[];
  cwd: string;
  env?: Record<string, string>;
  input?: string;
  onStdout?: (chunk: string) => void;
  onStderr?: (chunk: string) => void;
  signal?: AbortSignal;
}

export type RuntimeCommandRunner = (command: RuntimeCommand) => Promise<void>;

export class ConversionRuntime {
  readonly #bundledWorker?: (
    capability: ConversionCapability,
    signal: AbortSignal | undefined,
    run: RuntimeCommandRunner,
  ) => Promise<{ python: string; env: Record<string, string> } | null>;
  readonly #pixi: string;
  readonly #manifestDirectory: string;
  readonly #resolveManifestDirectory: () => string | Promise<string>;
  readonly #workerDirectory: string;
  readonly #environment: Record<string, string> | undefined;
  readonly #run: RuntimeCommandRunner;
  readonly #forceTerminate: () => Promise<void>;
  readonly #ensureExecutable: (signal?: AbortSignal) => Promise<void>;
  readonly #verifyManifest: () => Promise<void>;
  readonly #cleanupCapability: (
    capability: ConversionCapability,
  ) => Promise<void>;
  readonly #capabilityReady:
    ((capability: ConversionCapability) => Promise<boolean>) | undefined;
  readonly #acquireCapability: (
    capability: ConversionCapability,
  ) => (() => void | Promise<void>) | Promise<() => void | Promise<void>>;
  readonly #lockedVersions: LockedCapabilityVersions | null;
  readonly #ready = new Set<ConversionCapability>();
  readonly #approvals = new Map<string, () => void>();

  constructor(options: {
    bundledWorker?: (
      capability: ConversionCapability,
      signal: AbortSignal | undefined,
      run: RuntimeCommandRunner,
    ) => Promise<{ python: string; env: Record<string, string> } | null>;
    pixi: string;
    manifestDirectory: string;
    resolveManifestDirectory?: () => string | Promise<string>;
    workerDirectory: string;
    pixiHome: string | null;
    pixiCacheDirectory?: string | null;
    run?: RuntimeCommandRunner;
    forceTerminate?: () => Promise<void>;
    bootstrap?: (pixiExecutable: string, signal?: AbortSignal) => Promise<void>;
    executableExists?: (path: string) => Promise<boolean>;
    verifyManifest?: () => Promise<void>;
    cleanupCapability?: (capability: ConversionCapability) => Promise<void>;
    capabilityReady?: (capability: ConversionCapability) => Promise<boolean>;
    acquireCapability?: (
      capability: ConversionCapability,
    ) => Promise<() => void | Promise<void>>;
    lockedVersions?: LockedCapabilityVersions;
  }) {
    this.#bundledWorker = options.bundledWorker;
    this.#pixi = options.pixi;
    this.#manifestDirectory = options.manifestDirectory;
    this.#resolveManifestDirectory =
      options.resolveManifestDirectory ?? (() => this.#manifestDirectory);
    this.#workerDirectory = options.workerDirectory;
    this.#environment = options.pixiHome
      ? {
          PIXI_HOME: options.pixiHome,
          ...(options.pixiCacheDirectory
            ? { PIXI_CACHE_DIR: options.pixiCacheDirectory }
            : {}),
        }
      : undefined;
    this.#verifyManifest = options.verifyManifest ?? (async () => undefined);
    this.#cleanupCapability =
      options.cleanupCapability ?? (async () => undefined);
    this.#capabilityReady = options.capabilityReady;
    this.#acquireCapability =
      options.acquireCapability ?? (() => () => undefined);
    this.#lockedVersions = options.lockedVersions ?? null;
    const processTrees = new ProcessTreeRunner();
    this.#run = options.run ?? ((command) => processTrees.run(command));
    this.#forceTerminate =
      options.forceTerminate ?? (() => processTrees.forceTerminate());
    const executableExists =
      options.executableExists ??
      (async (path: string) => {
        try {
          await access(path);
          return true;
        } catch {
          return false;
        }
      });
    this.#ensureExecutable = async (signal) => {
      if (await executableExists(this.#pixi)) return;
      if (!options.bootstrap)
        throw new Error(
          "Pixi is missing and this service host did not provide a bootstrap.",
        );
      await options.bootstrap(this.#pixi, signal);
    };
  }

  forceTerminate(): Promise<void> {
    return this.#forceTerminate();
  }

  acknowledgeProvisioning(requestId: string): boolean {
    const approve = this.#approvals.get(requestId);
    if (!approve) return false;
    approve();
    return true;
  }

  async #waitForApproval(
    requestId: string,
    signal?: AbortSignal,
  ): Promise<void> {
    if (signal?.aborted) throw abortError();
    await new Promise<void>((resolveApproval, rejectApproval) => {
      const onAbort = () => {
        this.#approvals.delete(requestId);
        rejectApproval(abortError());
      };
      const approve = () => {
        this.#approvals.delete(requestId);
        signal?.removeEventListener("abort", onAbort);
        resolveApproval();
      };
      this.#approvals.set(requestId, approve);
      signal?.addEventListener("abort", onAbort, { once: true });
    });
  }

  async provision(
    capability: ConversionCapability,
    requestId: string,
    onEvent: (event: ConversionJobEvent) => void,
    signal?: AbortSignal,
    waitForApproval?: (approval: Promise<void>) => Promise<void>,
  ): Promise<void> {
    if (this.#capabilityReady) {
      if (await this.#capabilityReady(capability)) {
        await this.#ensureExecutable(signal);
        this.#ready.add(capability);
        return;
      }
      this.#ready.delete(capability);
    } else if (this.#ready.has(capability)) {
      return;
    }
    const initialManifestResolution = this.#resolveManifestDirectory();
    const initialManifestDirectory =
      typeof initialManifestResolution === "string"
        ? initialManifestResolution
        : await initialManifestResolution;
    const disclosure = CAPABILITY_INSTALL_ESTIMATES[capability];
    const lockedVersions =
      this.#lockedVersions ??
      parseLockedCapabilityVersions(
        await readFile(join(initialManifestDirectory, "pixi.lock"), "utf8"),
      );
    const versions = lockedVersions[capability];
    onEvent({
      protocol: CONVERSION_PROTOCOL_VERSION,
      requestId,
      type: "provisioning-disclosure",
      capability,
      capabilityName: disclosure.name,
      versions: [...versions],
      estimatedBytes: disclosure.estimatedBytes,
      estimateKind: disclosure.estimateKind,
      destination: join(initialManifestDirectory, ".pixi", "envs", capability),
      credits: [
        { name: "Pixi", license: "BSD-3-Clause" },
        {
          name: "conda-forge packages",
          license: "See the pinned pixi.lock and third-party notices",
        },
      ],
    });
    const approval = this.#waitForApproval(requestId, signal);
    if (waitForApproval) await waitForApproval(approval);
    else await approval;
    // Another approved job may have installed this environment while we waited.
    if (this.#ready.has(capability)) {
      signal?.throwIfAborted();
      return;
    }
    const total = disclosure.estimatedBytes;
    onEvent({
      protocol: CONVERSION_PROTOCOL_VERSION,
      requestId,
      type: "progress",
      stage: "provisioning",
      completed: 0,
      total,
      unit: "bytes",
      message: `Installing ${disclosure.name} (estimated ${Math.ceil(total / 1_000_000)} MB apparent file size)`,
    });
    try {
      await this.#ensureExecutable(signal);
      await this.#verifyManifest();
      const manifestDirectory = await this.#resolveManifestDirectory();
      await this.#run({
        executable: this.#pixi,
        cwd: manifestDirectory,
        env: this.#environment,
        args: [
          "install",
          "--manifest-path",
          join(manifestDirectory, "pixi.toml"),
          "--locked",
          "-e",
          capability,
        ],
        signal,
      });
    } catch (cause) {
      try {
        await this.#cleanupCapability(capability);
      } catch {
        // Preserve the provisioning failure; cleanup is best-effort here.
      }
      throw cause;
    }
    this.#ready.add(capability);
    onEvent({
      protocol: CONVERSION_PROTOCOL_VERSION,
      requestId,
      type: "progress",
      stage: "provisioning",
      completed: total,
      total,
      unit: "bytes",
      message: `${disclosure.name} tools are ready`,
    });
  }

  async execute(
    input: unknown,
    onEvent: (event: ConversionJobEvent) => void,
    signal?: AbortSignal,
    waitForApproval?: (approval: Promise<void>) => Promise<void>,
  ): Promise<void> {
    const request: ConversionJobRequest =
      conversionJobRequestSchema.parse(input);
    // ZIP-to-PMTiles needs only GDAL, already present in the raster toolchain.
    // Keep the worker request's vector capability; select its execution environment.
    const environment =
      request.capability === "vector" &&
      request.operation === "prepare" &&
      request.options.target === "pmtiles" &&
      request.input.path.toLowerCase().endsWith(".zip")
        ? "raster"
        : request.capability;
    const acquisition = this.#acquireCapability(environment);
    const releaseCapability =
      acquisition instanceof Promise ? await acquisition : acquisition;
    let executionFailure: unknown;
    try {
      const bundled = this.#bundledWorker
        ? await this.#bundledWorker(environment, signal, this.#run)
        : null;
      if (!bundled)
        await this.provision(
          environment,
          request.requestId,
          onEvent,
          signal,
          waitForApproval,
        );
      await this.#verifyManifest();
      const manifestDirectory = await this.#resolveManifestDirectory();
      let buffered = "";
      let parseFailure: unknown;
      await this.#run({
        executable: bundled?.python ?? this.#pixi,
        cwd: manifestDirectory,
        env: bundled?.env ?? this.#environment,
        args: bundled
          ? [join(this.#workerDirectory, "worker.py")]
          : [
              "run",
              "--manifest-path",
              join(manifestDirectory, "pixi.toml"),
              "--locked",
              "-e",
              environment,
              "python",
              join(this.#workerDirectory, "worker.py"),
            ],
        input: `${JSON.stringify(request)}\n`,
        signal,
        onStdout: (chunk) => {
          if (parseFailure) return;
          buffered += chunk;
          const lines = buffered.split("\n");
          buffered = lines.pop() ?? "";
          try {
            for (const line of lines) {
              if (line.trim())
                onEvent(conversionJobEventSchema.parse(JSON.parse(line)));
            }
          } catch (cause) {
            parseFailure = cause;
          }
        },
      });
      if (parseFailure) throw parseFailure;
      if (buffered.trim()) {
        try {
          onEvent(conversionJobEventSchema.parse(JSON.parse(buffered)));
        } catch (cause) {
          throw new Error("The conversion worker returned an invalid event.", {
            cause,
          });
        }
      }
    } catch (cause) {
      executionFailure = cause;
      throw cause;
    } finally {
      try {
        await releaseCapability();
      } catch (releaseFailure) {
        if (executionFailure === undefined) throw releaseFailure;
      }
    }
  }
}

function abortError(): Error {
  const error = new Error("Provisioning was cancelled.");
  error.name = "AbortError";
  return error;
}
