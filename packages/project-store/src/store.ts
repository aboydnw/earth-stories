import {
  acquireLibraryReferenceLock,
  resolveProjectAsset,
  workspaceDataLocator,
  WorkspaceDataStore,
} from "./workspaceData.js";
import { acquireWriteLock } from "./writeLock.js";
import { toComposedProject } from "@earth-stories/story-schema";
import {
  listArtworkRevisions,
  readArtworkRevision,
  reconcileArtworkRevision,
  prepareArtworkRestore,
  prepareArtworkRevisions,
  commitArtworkRevisions,
} from "./artwork-revisions.js";
import type {
  ArtworkRevision,
  ArtworkRevisionSummary,
  ArtworkTarget,
  ArtworkRestore,
} from "@earth-stories/story-schema";
import {
  importCandidateDirectory,
  serializeCandidate,
  type CandidateImport,
} from "./importCandidate.js";
import { createHash, randomUUID } from "node:crypto";
import { setTimeout as wait } from "node:timers/promises";
import {
  copyFile,
  lstat,
  link,
  mkdir,
  open,
  readFile,
  readdir,
  rename,
  rm,
  stat,
  unlink,
  writeFile,
} from "node:fs/promises";
import { dirname, join, relative, resolve, sep } from "node:path";
import {
  parseStoryProject,
  storyProjectSchema,
  type StoryProject,
  type ProjectSource,
} from "@earth-stories/story-schema";

const STORY_FILENAME = "story.json";
const DEFAULT_BASEMAP = {
  id: "carto-positron",
  label: "CARTO Positron",
  styleUrl: "https://basemaps.cartocdn.com/gl/positron-gl-style/style.json",
  attribution: "© OpenStreetMap contributors © CARTO",
} as const;

export interface ProjectSummary {
  id: string;
  title: string;
  description: string;
  updated: string;
  chapterCount: number;
  isExample: boolean;
  invalidReason?: string;
}

const MAX_BACKUPS = 20;
const WINDOWS_RESERVED_NAME = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])$/i;

function nextUpdated(previous: string): string {
  return new Date(Math.max(Date.now(), Date.parse(previous) + 1)).toISOString();
}

async function retryFileOperation(operation: () => Promise<void>) {
  for (let attempt = 0; ; attempt += 1) {
    try {
      await operation();
      return;
    } catch (cause) {
      const retryable =
        cause instanceof Error &&
        "code" in cause &&
        ["EACCES", "EBUSY", "EPERM"].includes(String(cause.code));
      if (!retryable || attempt >= 4) throw cause;
      await wait(50 * 2 ** attempt);
    }
  }
}

export interface CreateProjectInput {
  title: string;
  description?: string;
  author?: string | null;
}

export interface ImportedAsset {
  path: string;
  filename: string;
  sizeBytes: number;
}

export interface TemplateAssetFile {
  /** Project-relative destination, e.g. "assets/overview.png". */
  path: string;
  contents: Uint8Array;
}

function slugify(value: string): string {
  const slug = value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
  return WINDOWS_RESERVED_NAME.test(slug) ? `${slug}-story` : slug;
}

function assertSafeId(id: string): void {
  if (!/^[a-z0-9][a-z0-9-]{0,63}$/.test(id)) {
    throw new Error("Invalid project ID");
  }
}

function isInside(root: string, candidate: string): boolean {
  const path = relative(root, candidate);
  return path === "" || (!path.startsWith(`..${sep}`) && path !== "..");
}

export class ProjectStore {
  readonly root: string;

  constructor(root: string) {
    this.root = resolve(root);
  }

  async initialize(): Promise<void> {
    await mkdir(this.root, { recursive: true });
  }

  private directory(id: string): string {
    assertSafeId(id);
    return join(this.root, id);
  }

  async list(): Promise<ProjectSummary[]> {
    await this.initialize();
    const entries = await readdir(this.root, { withFileTypes: true });
    const projects: ProjectSummary[] = [];

    await Promise.all(
      entries.map(async (entry) => {
        if (!entry.isDirectory() || entry.name.startsWith(".")) return;
        try {
          const project = await this.read(entry.name);
          projects.push({
            id: project.id,
            title: project.metadata.title,
            description: project.metadata.description,
            updated: project.metadata.updated,
            chapterCount: project.chapters.length,
            isExample: project.id.startsWith("example-"),
          });
        } catch (cause) {
          const storyPath = join(this.root, entry.name, STORY_FILENAME);
          try {
            const info = await stat(storyPath);
            projects.push({
              id: entry.name,
              title: entry.name,
              description: "This project could not be opened.",
              updated: info.mtime.toISOString(),
              chapterCount: 0,
              isExample: entry.name.startsWith("example-"),
              invalidReason:
                cause instanceof Error
                  ? cause.message
                  : "The project file is invalid.",
            });
          } catch {
            // Directories without story.json are not Earth Stories projects.
          }
        }
      }),
    );

    return projects.sort((a, b) => b.updated.localeCompare(a.updated));
  }

  async create(input: CreateProjectInput): Promise<StoryProject> {
    const title = input.title.trim();
    if (!title) throw new Error("Project title is required");
    await this.initialize();

    const candidate = slugify(title) || "untitled-story";
    const base = candidate.startsWith("example-")
      ? `story-${candidate}`
      : candidate;
    let id = base;
    let suffix = 2;
    while (await this.exists(id)) {
      id = `${base}-${suffix}`;
      suffix += 1;
    }

    const now = new Date().toISOString();
    const project = storyProjectSchema.parse({
      schema: "earth-stories/project/v4",
      publication: { theme: "article", profile: "connected" },
      id,
      metadata: {
        title,
        description: input.description?.trim() ?? "",
        author: input.author ?? null,
        created: now,
        updated: now,
      },
      basemap: DEFAULT_BASEMAP,
      sources: [],
      dataAssets: [],
      chapters: [
        {
          id: randomUUID(),
          type: "prose",
          title: "Opening",
          narrative: "",
        },
      ],
    });

    await mkdir(this.directory(id), { recursive: false });
    await this.writeAtomic(id, project, false);
    return project;
  }

  async importCandidate(input: CandidateImport): Promise<StoryProject> {
    assertSafeId(input.destinationId);
    await this.initialize();
    return serializeCandidate(
      `${this.root}/${input.destinationId}`,
      async () => {
        const lockPath = join(
          this.root,
          `.candidate-${input.destinationId}.lock`,
        );
        const lock = await this.acquireWriteLock(lockPath, true);
        try {
          return await importCandidateDirectory(this.root, input);
        } finally {
          await lock.close();
          await unlink(lockPath).catch(() => undefined);
        }
      },
    );
  }

  async createFromTemplate(
    template: StoryProject,
    assetFiles: TemplateAssetFile[] = [],
  ): Promise<StoryProject> {
    const validated = storyProjectSchema.parse(template);
    await this.initialize();
    const id = validated.id;
    assertSafeId(id);
    if (!id.startsWith("example-"))
      throw new Error('Example template IDs must start with "example-"');
    if (await this.exists(id)) return this.read(id);
    const now = new Date().toISOString();
    const project = storyProjectSchema.parse({
      ...structuredClone(validated),
      id,
      metadata: { ...validated.metadata, created: now, updated: now },
    });
    await mkdir(this.directory(id), { recursive: false });
    try {
      for (const file of assetFiles) {
        const destination = this.assetPath(id, file.path);
        await mkdir(dirname(destination), { recursive: true });
        await writeFile(destination, file.contents, { flag: "wx" });
      }
      await this.writeAtomic(id, project, false);
    } catch (cause) {
      await rm(this.directory(id), { recursive: true, force: true });
      throw cause;
    }
    return project;
  }

  async read(id: string): Promise<StoryProject> {
    const contents = await readFile(
      join(this.directory(id), STORY_FILENAME),
      "utf8",
    );
    return parseStoryProject(JSON.parse(contents) as unknown);
  }

  async workspaceDataUsage(datasetId: string): Promise<string[]> {
    const projects = await this.list();
    const used: string[] = [];
    const references = (project: StoryProject) =>
      project.sources.some(
        (source) =>
          source.id === datasetId ||
          workspaceDataLocator(source).startsWith(
            `workspace-data/${datasetId}/`,
          ),
      );
    for (const summary of projects) {
      if (summary.invalidReason)
        throw new Error(
          `Cannot check dataset usage until story "${summary.title}" can be opened.`,
        );
      const project = await this.read(summary.id);
      if (references(project)) used.push(project.metadata.title);
    }
    // Archived projects are recoverable and still own their references.
    const trash = join(this.root, ".trash");
    const archived = await readdir(trash, { withFileTypes: true }).catch(
      (cause: NodeJS.ErrnoException) => {
        if (cause.code === "ENOENT") return [];
        throw cause;
      },
    );
    for (const entry of archived) {
      if (!entry.isDirectory()) continue;
      const file = join(trash, entry.name, STORY_FILENAME);
      let project: StoryProject;
      try {
        project = parseStoryProject(JSON.parse(await readFile(file, "utf8")));
      } catch {
        throw new Error("Cannot check dataset usage in an archived story.");
      }
      if (references(project))
        used.push(`${project.metadata.title} (archived)`);
    }
    const library = await new WorkspaceDataStore(this.root).list();
    for (const source of library.sources) {
      if (
        source.id !== datasetId &&
        (source.provenance.parentSourceId === datasetId ||
          workspaceDataLocator(source).startsWith(
            `workspace-data/${datasetId}/`,
          ))
      )
        used.push(`${source.label} (derived dataset)`);
    }
    return [...new Set(used)];
  }

  async save(id: string, value: unknown): Promise<StoryProject> {
    const project = storyProjectSchema.parse(value);
    if (project.id !== id) throw new Error("Project ID cannot be changed");
    return this.writeAtomicWithCheck(id, true, async () => {
      const current = await this.read(id);
      if (project.metadata.updated !== current.metadata.updated) {
        throw new Error(
          "This story changed on disk after you opened it. Reopen the story before saving so those changes are not overwritten.",
        );
      }
      return storyProjectSchema.parse({
        ...project,
        metadata: {
          ...project.metadata,
          created: current.metadata.created,
          updated: nextUpdated(current.metadata.updated),
        },
      });
    });
  }

  async addSource(
    id: string,
    source: ProjectSource,
    libraryDatasetId?: string,
  ): Promise<StoryProject> {
    return this.writeAtomicWithCheck(
      id,
      true,
      async () => {
        const current = await this.read(id);
        if (current.sources.some((item) => item.id === source.id))
          return { unchanged: current };
        return storyProjectSchema.parse({
          ...current,
          sources: [...current.sources, source],
          metadata: {
            ...current.metadata,
            updated: nextUpdated(current.metadata.updated),
          },
        });
      },
      { libraryDatasetId },
    );
  }

  async applyEnhancement(
    id: string,
    value: unknown,
    original: StoryProject,
    verifyAssets: () => Promise<void> = async () => {},
    artwork: { path: string; digest: string; contents: Uint8Array }[] = [],
    revisions: ArtworkRevision[] = [],
  ): Promise<StoryProject> {
    const project = storyProjectSchema.parse(value);
    if (project.id !== id || original.id !== id)
      throw new Error("Project ID cannot be changed");
    return this.writeAtomicWithCheck(
      id,
      true,
      async () => {
        const current = await this.read(id);
        const withoutUpdated = (p: StoryProject) =>
          JSON.stringify({ ...p, metadata: { ...p.metadata, updated: "" } });
        // Recover an apply whose story save succeeded before its job receipt was saved.
        if (withoutUpdated(current) === withoutUpdated(project))
          return { unchanged: current };
        await verifyAssets();
        if (JSON.stringify(current) !== JSON.stringify(original))
          throw new Error(
            "This story changed during generation. Edit the brief and generate again before applying.",
          );
        // Materialize reviewed artwork under the same project lock, before the atomic story save.
        // Failed saves can leave unreferenced content-addressed files, never a partially updated story.
        let total = 0;
        for (const asset of artwork) {
          total += asset.contents.byteLength;
          if (
            total > 100 * 1024 * 1024 ||
            asset.contents.byteLength > 20 * 1024 * 1024 ||
            !/^[a-f0-9]{64}$/.test(asset.digest) ||
            asset.path !== `assets/${asset.digest}.png` ||
            createHash("sha256").update(asset.contents).digest("hex") !==
              asset.digest ||
            !project.sources.some(
              (s) => s.kind === "image" && s.path === asset.path,
            )
          )
            throw new Error("Invalid supplied artwork.");
        }
        if (artwork.length) {
          const directory = join(this.directory(id), "assets");
          await mkdir(directory, { recursive: true });
          if ((await lstat(directory)).isSymbolicLink())
            throw new Error("Artwork directory cannot be a symbolic link.");
          for (const asset of artwork) {
            const destination = this.assetPath(id, asset.path);
            const existing = await lstat(destination).catch(
              (e: NodeJS.ErrnoException) => {
                if (e.code === "ENOENT") return null;
                throw e;
              },
            );
            if (existing) {
              if (
                !existing.isFile() ||
                existing.isSymbolicLink() ||
                createHash("sha256")
                  .update(await readFile(destination))
                  .digest("hex") !== asset.digest
              )
                throw new Error("Supplied artwork destination conflict.");
            } else {
              const file = await open(destination, "wx", 0o600);
              try {
                await file.writeFile(asset.contents);
                await file.sync();
              } catch (error) {
                await file.close();
                await rm(destination, { force: true });
                throw error;
              }
              await file.close();
            }
          }
        }
        return storyProjectSchema.parse({
          ...project,
          metadata: {
            ...project.metadata,
            created: current.metadata.created,
            updated: nextUpdated(current.metadata.updated),
          },
        });
      },
      {
        beforeWrite: async () =>
          prepareArtworkRevisions(
            this.directory(id),
            revisions,
            original,
            project,
          ),
        afterWrite: async (current) =>
          commitArtworkRevisions(this.directory(id), revisions, current),
      },
    );
  }

  async artworkRevisions(id: string) {
    let result: ArtworkRevisionSummary[] = [];
    await this.writeAtomicWithCheck(id, false, async () => {
      const current = await this.read(id);
      result = await listArtworkRevisions(this.directory(id), current);
      return { unchanged: current };
    });
    return result;
  }
  async restoreArtworkPreview(
    id: string,
    revisionId: string,
    input: {
      expectedUpdated: string;
      target: ArtworkTarget;
      draft?: StoryProject;
    },
  ): Promise<ArtworkRestore> {
    let result: ArtworkRestore | undefined;
    await this.writeAtomicWithCheck(id, false, async () => {
      const current = await this.read(id);
      if (current.metadata.updated !== input.expectedUpdated)
        throw new Error(
          "The story changed. Reload before restoring previous artwork.",
        );
      const draft = input.draft
        ? storyProjectSchema.parse(input.draft)
        : current;
      if (draft.id !== id || draft.metadata.updated !== input.expectedUpdated)
        throw new Error("The draft does not match this story revision.");
      result = prepareArtworkRestore(
        draft,
        await reconcileArtworkRevision(
          this.directory(id),
          await readArtworkRevision(this.directory(id), revisionId),
          current,
        ),
        input.target,
      );
      return { unchanged: current };
    });
    return result!;
  }

  async archive(id: string): Promise<void> {
    await this.read(id);
    const trash = join(this.root, ".trash");
    await mkdir(trash, { recursive: true });
    const archivedAt = new Date().toISOString().replace(/[:.]/g, "-");
    await retryFileOperation(() =>
      rename(this.directory(id), join(trash, `${id}-${archivedAt}`)),
    );
  }

  assetPath(id: string, requestedPath: string): string {
    const projectDirectory = this.directory(id);
    const candidate = resolve(projectDirectory, requestedPath);
    if (
      !isInside(projectDirectory, candidate) ||
      candidate === projectDirectory
    ) {
      throw new Error("Asset path escapes the project directory");
    }
    return candidate;
  }

  projectPath(id: string): string {
    return this.directory(id);
  }

  async importAsset(
    id: string,
    filename: string,
    contents: Uint8Array,
  ): Promise<ImportedAsset> {
    await this.read(id);
    const { assetsDirectory, candidate } = await this.allocateAssetPath(
      id,
      filename,
    );
    await writeFile(join(assetsDirectory, candidate), contents, { flag: "wx" });
    return {
      path: `assets/${candidate}`,
      filename: candidate,
      sizeBytes: contents.byteLength,
    };
  }

  async importAssetStream(
    id: string,
    filename: string,
    chunks: AsyncIterable<Uint8Array>,
    maxBytes: number,
  ): Promise<ImportedAsset> {
    await this.read(id);
    const { assetsDirectory, candidate } = await this.allocateAssetPath(
      id,
      filename,
    );
    const destination = join(assetsDirectory, candidate);
    const handle = await open(destination, "wx", 0o600);
    let sizeBytes = 0;
    try {
      for await (const chunk of chunks) {
        sizeBytes += chunk.byteLength;
        if (sizeBytes > maxBytes)
          throw new Error(
            `Asset exceeds the ${Math.floor(maxBytes / 1024 / 1024)} MB local import limit`,
          );
        await handle.write(chunk);
      }
      await handle.sync();
    } catch (cause) {
      await handle.close();
      await unlink(destination).catch(() => undefined);
      throw cause;
    }
    await handle.close();
    return {
      path: `assets/${candidate}`,
      filename: candidate,
      sizeBytes,
    };
  }

  private async allocateAssetPath(
    id: string,
    filename: string,
  ): Promise<{ assetsDirectory: string; candidate: string }> {
    let safeName = filename
      .normalize("NFKC")
      .replace(/[^a-zA-Z0-9._-]+/g, "-")
      .replace(/^-+/, "")
      .replace(/[. ]+$/, "");
    if (!safeName || safeName === "." || safeName === "..")
      throw new Error("Asset filename is invalid");
    const safeDot = safeName.lastIndexOf(".");
    const safeStem = safeDot > 0 ? safeName.slice(0, safeDot) : safeName;
    if (WINDOWS_RESERVED_NAME.test(safeStem)) {
      safeName =
        safeDot > 0
          ? `${safeStem}-file${safeName.slice(safeDot)}`
          : `${safeStem}-file`;
    }
    const assetsDirectory = join(this.directory(id), "assets");
    await mkdir(assetsDirectory, { recursive: true });
    let candidate = safeName;
    let suffix = 2;
    const dot = safeName.lastIndexOf(".");
    const stem = dot > 0 ? safeName.slice(0, dot) : safeName;
    const extension = dot > 0 ? safeName.slice(dot) : "";
    while (await this.existsAsset(join(assetsDirectory, candidate))) {
      candidate = `${stem}-${suffix}${extension}`;
      suffix += 1;
    }
    return { assetsDirectory, candidate };
  }

  private async existsAsset(path: string): Promise<boolean> {
    try {
      await stat(path);
      return true;
    } catch (error) {
      if (error instanceof Error && "code" in error && error.code === "ENOENT")
        return false;
      throw error;
    }
  }

  private async exists(id: string): Promise<boolean> {
    try {
      await stat(this.directory(id));
      return true;
    } catch (error) {
      if (
        error instanceof Error &&
        "code" in error &&
        error.code === "ENOENT"
      ) {
        return false;
      }
      throw error;
    }
  }

  private async writeAtomic(
    id: string,
    project: StoryProject,
    createBackup: boolean,
  ): Promise<void> {
    await this.writeAtomicWithCheck(id, createBackup, async () => project);
  }

  private async writeAtomicWithCheck(
    id: string,
    createBackup: boolean,
    projectFactory: () => Promise<StoryProject | { unchanged: StoryProject }>,
    hooks: {
      libraryDatasetId?: string;
      beforeWrite?: () => Promise<void>;
      afterWrite?: (project: StoryProject) => Promise<void>;
    } = {},
  ): Promise<StoryProject> {
    const projectDirectory = this.directory(id);
    const storyPath = join(projectDirectory, STORY_FILENAME);
    const lockPath = join(projectDirectory, ".earth-stories-write.lock");
    const temporaryPath = join(
      projectDirectory,
      `${STORY_FILENAME}.${randomUUID()}.tmp`,
    );
    const lock = await this.acquireWriteLock(lockPath);
    let releaseReferences: (() => Promise<void>) | undefined;

    try {
      const result = await projectFactory();
      if ("unchanged" in result) {
        await hooks.afterWrite?.(result.unchanged);
        return result.unchanged;
      }
      const project = result;
      const shared = project.sources.filter((source) =>
        workspaceDataLocator(source).startsWith("workspace-data/"),
      );
      // Connected library sources are also saved through ordinary editor drafts.
      // Serialize shared reference commits with deletion, including first use.
      if (shared.length || hooks.libraryDatasetId) {
        releaseReferences = await acquireLibraryReferenceLock(this.root);
        if (hooks.libraryDatasetId)
          await new WorkspaceDataStore(this.root).read(hooks.libraryDatasetId);
        for (const source of shared) {
          const locator = workspaceDataLocator(source);
          const datasetId = locator.split("/")[1];
          await new WorkspaceDataStore(this.root).read(datasetId);
          await resolveProjectAsset(projectDirectory, locator);
        }
      }
      await hooks.beforeWrite?.();
      if (createBackup) {
        const privateDirectory = join(projectDirectory, ".earth-stories");
        await mkdir(privateDirectory, { recursive: true });
        if ((await lstat(privateDirectory)).isSymbolicLink())
          throw new Error(
            "Project history directory cannot be a symbolic link.",
          );
        const previous = await readFile(storyPath, "utf8");
        const nextSchema = toComposedProject(project).schema;
        if (JSON.parse(previous).schema !== nextSchema) {
          const preserved = join(
            privateDirectory,
            nextSchema === "earth-stories/project/v7"
              ? "pre-v7-story.json"
              : nextSchema === "earth-stories/project/v6"
                ? "pre-v6-story.json"
                : "pre-v5-story.json",
          );
          const existing = await lstat(preserved).catch(
            (error: NodeJS.ErrnoException) => {
              if (error.code === "ENOENT") return null;
              throw error;
            },
          );
          if (existing && (!existing.isFile() || existing.isSymbolicLink()))
            throw new Error("Invalid pre-migration backup.");
          if (!existing) {
            const temporaryBackup = `${preserved}.${randomUUID()}.tmp`;
            try {
              const file = await open(temporaryBackup, "wx", 0o600);
              try {
                await file.writeFile(previous);
                await file.sync();
              } finally {
                await file.close();
              }
              await link(temporaryBackup, preserved);
            } finally {
              await unlink(temporaryBackup).catch(() => undefined);
            }
          }
        }
        const backupDirectory = join(
          projectDirectory,
          ".earth-stories",
          "backups",
        );
        await mkdir(backupDirectory, { recursive: true });
        if ((await lstat(backupDirectory)).isSymbolicLink())
          throw new Error("Backup directory cannot be a symbolic link.");
        const stamp = new Date().toISOString().replace(/[:.]/g, "-");
        await copyFile(storyPath, join(backupDirectory, `${stamp}.json`));
        const backups = (await readdir(backupDirectory))
          .filter((name) => name.endsWith(".json"))
          .sort()
          .reverse();
        await Promise.all(
          backups
            .slice(MAX_BACKUPS)
            .map((name) =>
              unlink(join(backupDirectory, name)).catch(() => undefined),
            ),
        );
      }

      const file = await open(temporaryPath, "wx");
      try {
        await file.writeFile(
          `${JSON.stringify(toComposedProject(project), null, 2)}\n`,
          "utf8",
        );
        await file.sync();
      } finally {
        await file.close();
      }
      await retryFileOperation(() => rename(temporaryPath, storyPath));
      await hooks.afterWrite?.(project);
      return project;
    } finally {
      await releaseReferences?.();
      await lock.close();
      await unlink(lockPath).catch(() => undefined);
      await unlink(temporaryPath).catch(() => undefined);
    }
  }

  private acquireWriteLock(lockPath: string, recoverDeadOwner = false) {
    return acquireWriteLock(lockPath, {
      recoverDeadOwner,
      busyMessage: recoverDeadOwner
        ? "This candidate is already being imported. Wait and retry."
        : "This story is already being saved. Wait a moment and try again.",
      invalidMessage: "Invalid candidate import lock.",
    });
  }
}
