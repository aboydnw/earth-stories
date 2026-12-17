import { DatasetUploadQueue } from "./DatasetUploadQueue";
import {
  ZarrConnectionConfiguration,
  type ZarrConfiguration,
} from "./ZarrConnectionConfiguration";
import { WorkspaceImport } from "./WorkspaceImport";
import type { DatasetImport } from "@earth-stories/story-schema";
import { formatDatasetBytes } from "./DatasetImport";
import { WorkspaceRasterPreparation } from "./WorkspaceRasterPreparation";
import { SourceDetailsEditor } from "./SourceDetailsEditor";
import { sourceChapterIds } from "./sourceUsage";
import {
  lazy,
  Suspense,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from "react";
import {
  ArrowLeft,
  CloudArrowDown,
  Database,
  FileArrowUp,
  Link,
  MapTrifold,
  Plus,
} from "@phosphor-icons/react";
import { compileProject } from "@earth-stories/publisher/compile";
import type {
  PublicationAsset,
  ProjectSource,
  StoryProject,
} from "@earth-stories/story-schema";
import { createDefaultSourceProvenance } from "@earth-stories/story-schema";
import {
  CollapsibleSection,
  Text,
  ConfirmDialog,
  BrandSpinner,
  ActionButton,
  DataSourceRow,
  OverflowMenu,
  type OverflowAction,
  FormField,
  PanelShell,
  SelectInput,
  StatePanel,
  TextInput,
} from "@earth-stories/ui";
import {
  deleteWorkspaceData,
  discoverSource,
  listWorkspaceData,
  connectWorkspaceData,
  updateWorkspaceData,
  saveProject,
  openProject,
  type ExampleCatalog,
  type ExampleConnection,
  type ProjectSummary,
} from "./api";
import { connectedSource, type ConnectableKind } from "./workspaceData";

interface DataItem {
  key: string;
  project: StoryProject;
  source: ProjectSource;
  usedBy: number;
  example: boolean;
  library?: boolean;
}

const MapChapter = lazy(async () => ({
  default: (await import("@earth-stories/viewer/map")).MapChapter,
}));

const defaultCamera = {
  center: [0, 20] as [number, number],
  zoom: 1.5,
  bearing: 0,
  pitch: 0,
};

function sourcePath(source: ProjectSource) {
  return source.kind === "local-geojson" ||
    source.kind === "image" ||
    source.kind === "csv"
    ? source.path
    : source.locator;
}

function assetHref(item: DataItem, asset: PublicationAsset) {
  const path = sourcePath(item.source);
  if (item.source.kind === "zarr" || item.source.kind === "xyz") return path;
  if (item.library)
    return `/api/data-library/${encodeURIComponent(item.source.id)}/content`;
  if (item.example)
    return `/api/examples/connections/${encodeURIComponent(item.source.id)}/content`;
  if (asset.delivery === "connected")
    return `/api/projects/${encodeURIComponent(item.project.id)}/sources/${encodeURIComponent(item.source.id)}/content`;
  if (/^https?:\/\//i.test(path)) return path;
  return `/api/projects/${encodeURIComponent(item.project.id)}/assets/${path
    .split("/")
    .map(encodeURIComponent)
    .join("/")}`;
}

export function DataWorkspace({
  projects,
  examples,
  onOpenStory,
  selectedDatasetId,
  onDatasetChange,
}: {
  projects: ProjectSummary[];
  examples: ExampleCatalog | null;
  onOpenStory: (id: string) => void;
  selectedDatasetId: string | null;
  onDatasetChange: (id: string | null) => void;
}) {
  const removedUploadIds = useRef(new Set<string>());
  const [rawImports, setRawImports] = useState<DatasetImport[]>([]);
  const [activeImport, setActiveImport] = useState<DatasetImport | null>(null);
  const [deleteImport, setDeleteImport] = useState<DatasetImport | null>(null);
  const [preparations, setPreparations] = useState<
    Record<string, { source: ProjectSource; openRequest: number }>
  >({});
  const [pendingPreparationIds, setPendingPreparationIds] = useState<string[]>(
    [],
  );
  useEffect(() => {
    if (!rawImports.length && !pendingPreparationIds.length) return;
    let active = true;
    const timer = setInterval(() => {
      listWorkspaceData()
        .then(
          ({ sources, imports, pendingPreparationIds, pendingRasterIds }) => {
            if (!active) return;
            setLibrarySources(
              sources.filter(
                (source) => !removedUploadIds.current.has(source.id),
              ),
            );
            setRawImports(
              (imports ?? []).filter(
                (item) => !removedUploadIds.current.has(item.id),
              ),
            );
            setPendingPreparationIds(
              (pendingPreparationIds ?? pendingRasterIds ?? []).filter(
                (id) => !removedUploadIds.current.has(id),
              ),
            );
          },
        )
        .catch((cause) => {
          if (active)
            setLibraryError(
              cause instanceof Error
                ? cause.message
                : "Could not refresh preparation status",
            );
        });
    }, 2000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [rawImports.length, pendingPreparationIds.length]);
  const [deleting, setDeleting] = useState<ProjectSource | null>(null);
  const [deletePending, setDeletePending] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [usageItem, setUsageItem] = useState<DataItem | null>(null);
  const [blockedDeletion, setBlockedDeletion] = useState(false);
  const [editing, setEditing] = useState<DataItem | null>(null);
  const [detailsDraft, setDetailsDraft] = useState<ProjectSource | null>(null);
  const [detailsSaving, setDetailsSaving] = useState(false);
  const [detailsError, setDetailsError] = useState<string | null>(null);
  function owningStories(item: DataItem) {
    return item.example
      ? []
      : item.library
        ? loadedProjects.filter((p) =>
            p.sources.some((source) => source.id === item.source.id),
          )
        : [item.project];
  }
  function showUsage(item: DataItem, blocked = false) {
    setBlockedDeletion(blocked);
    setUsageItem(item);
  }
  function requestDelete(source: ProjectSource) {
    const item = items.find(
      (item) => item.library && item.source.id === source.id,
    );
    if (item && owningStories(item).length) {
      showUsage(item, true);
      return;
    }
    setDeleting(source);
    setDeleteError(null);
  }
  function requestPreparation(source: ProjectSource, open = true) {
    setPreparations((current) => ({
      ...current,
      [source.id]: {
        source,
        openRequest: open ? (current[source.id]?.openRequest ?? 0) + 1 : 0,
      },
    }));
  }
  function downloadOriginal(source: ProjectSource) {
    return sourcePath(source).startsWith("workspace-data/") ? (
      <a
        href={`/api/data-library/${encodeURIComponent(source.id)}/original`}
        download
        aria-label={`Download original ${source.label}`}
      >
        Download original
      </a>
    ) : null;
  }
  const [librarySources, setLibrarySources] = useState<ProjectSource[]>([]);
  const [invalidEntries, setInvalidEntries] = useState<
    { id: string; reason: string }[]
  >([]);
  const [libraryError, setLibraryError] = useState<string | null>(null);
  const [loadedProjects, setLoadedProjects] = useState<StoryProject[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [warning, setWarning] = useState<string | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  const [uploadActive, setUploadActive] = useState(false);
  const [uploadCancelRequest, setUploadCancelRequest] = useState(0);
  const [addMode, setAddMode] = useState<"upload" | "connect">("upload");
  const [zarrConfiguration, setZarrConfiguration] =
    useState<ZarrConfiguration | null>(null);
  const [connectedUrl, setConnectedUrl] = useState("");
  const [connectedKind, setConnectedKind] = useState<ConnectableKind>("cog");
  const [connectionDiscovery, setConnectionDiscovery] = useState<Awaited<
    ReturnType<typeof discoverSource>
  > | null>(null);
  const [addPending, setAddPending] = useState(false);
  const [preparationSummary, setPreparationSummary] = useState<
    Record<string, string>
  >({});
  const [addError, setAddError] = useState<string | null>(null);
  const [addNotice, setAddNotice] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    listWorkspaceData()
      .then(
        ({
          sources,
          imports,
          invalidEntries,
          pendingPreparationIds,
          pendingRasterIds,
        }) => {
          pendingPreparationIds ??= pendingRasterIds ?? [];
          if (active) {
            setLibrarySources(
              sources.filter(
                (source) => !removedUploadIds.current.has(source.id),
              ),
            );
            setRawImports(
              (imports ?? []).filter(
                (item) => !removedUploadIds.current.has(item.id),
              ),
            );
            setInvalidEntries(invalidEntries);
            setPendingPreparationIds(
              pendingPreparationIds.filter(
                (id) => !removedUploadIds.current.has(id),
              ),
            );
            for (const source of sources)
              if (
                !removedUploadIds.current.has(source.id) &&
                pendingPreparationIds.includes(source.id)
              )
                requestPreparation(source, false);
          }
        },
      )
      .catch((cause) => {
        if (active)
          setLibraryError(
            cause instanceof Error
              ? cause.message
              : "Could not load shared data.",
          );
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    setWarning(null);
    Promise.allSettled(
      projects
        .filter((item) => !item.invalidReason)
        .map((item) => openProject(item.id)),
    )
      .then((results) => {
        if (!active) return;
        const loaded = results.flatMap((result) =>
          result.status === "fulfilled" ? [result.value] : [],
        );
        setLoadedProjects(loaded);
        const failed = results.length - loaded.length;
        if (failed > 0 && loaded.length > 0)
          setWarning(
            `${failed} project${failed === 1 ? "" : "s"} could not be opened. Available datasets remain usable.`,
          );
        if (results.length > 0 && loaded.length === 0) {
          const failure = results.find(
            (result): result is PromiseRejectedResult =>
              result.status === "rejected",
          );
          setError(
            failure?.reason instanceof Error
              ? failure.reason.message
              : "Couldn’t load the data library.",
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [projects]);

  const items = useMemo<DataItem[]>(() => {
    const projectItems = loadedProjects.flatMap((project) =>
      project.sources
        .filter(
          (source) =>
            source.kind !== "image" &&
            source.kind !== "csv" &&
            !librarySources.some((shared) => shared.id === source.id),
        )
        .map((source) => ({
          key: `${project.id}:${source.id}`,
          project,
          source,
          usedBy: sourceChapterIds(project, source.id).length,
          example: false,
        })),
    );
    const existingUrls = new Set(
      projectItems.map((item) => sourcePath(item.source)),
    );
    const exampleItems = (examples?.connections ?? [])
      .filter((example) => !existingUrls.has(example.locator))
      .map(exampleDataItem);
    const sharedItems = librarySources.map((source) => ({
      ...libraryDataItem(source),
      usedBy: loadedProjects.filter((project) =>
        project.sources.some((s) => s.id === source.id),
      ).length,
    }));
    return [...sharedItems, ...projectItems, ...exampleItems];
  }, [examples, loadedProjects, librarySources]);
  const selected = items.find((item) => item.key === selectedDatasetId) ?? null;

  function openAddPanel(mode: "upload" | "connect") {
    setAddMode(mode);
    setAddError(null);
    setAddOpen(true);
  }
  async function inspectConnectedSource() {
    try {
      setAddPending(true);
      setAddError(null);
      const discovery = await discoverSource(
        connectedUrl.trim(),
        connectedKind === "zarr" ? "zarr" : undefined,
      );
      setConnectionDiscovery(discovery);
      if (discovery.kind !== "unknown") setConnectedKind(discovery.kind);
    } catch (cause) {
      setAddError(
        cause instanceof Error
          ? cause.message
          : "Could not inspect this source.",
      );
    } finally {
      setAddPending(false);
    }
  }
  async function addWorkspaceData(event: FormEvent) {
    event.preventDefault();
    if (addMode === "upload") return;
    try {
      setAddPending(true);
      setAddError(null);
      const connected = connectedSource(
        connectedUrl.trim(),
        connectedKind,
        connectionDiscovery,
      );
      if (connected.kind === "zarr" && !zarrConfiguration)
        throw Error(
          "Inspect and configure the Zarr variable and spatial grid first.",
        );
      const source = await connectWorkspaceData(
        connected.kind === "zarr"
          ? {
              ...connected,
              ...zarrConfiguration!,
              provenance: {
                ...connected.provenance,
                transformations: [
                  "Author reviewed Zarr variable, indices and spatial metadata for this connection.",
                ],
              },
            }
          : connected,
      );
      setLibrarySources((current) => [...current, source]);
      setAddNotice(
        `${source.label} was added to the shared workspace library.`,
      );
      setAddOpen(false);
      setConnectedUrl("");
      setConnectionDiscovery(null);
    } catch (cause) {
      setAddError(
        cause instanceof Error ? cause.message : "Could not add this dataset.",
      );
    } finally {
      setAddPending(false);
    }
  }

  async function saveSource(item: DataItem, source: ProjectSource) {
    if (item.library) {
      const saved = await updateWorkspaceData(source);
      setLibrarySources((current) =>
        current.map((s) => (s.id === saved.id ? saved : s)),
      );
    } else {
      const latest = await openProject(item.project.id);
      const saved = await saveProject({
        ...latest,
        sources: latest.sources.map((s) => (s.id === source.id ? source : s)),
      });
      setLoadedProjects((current) =>
        current.map((p) => (p.id === saved.id ? saved : p)),
      );
    }
  }
  function rowActions(item: DataItem): OverflowAction[] {
    const actions: OverflowAction[] = [];
    if (!item.example)
      actions.push({
        label: "Edit details",
        onSelect: () => {
          setEditing(item);
          setDetailsDraft(item.source);
          setDetailsError(null);
        },
      });
    if (item.library && sourcePath(item.source).startsWith("workspace-data/")) {
      actions.push({
        label: "Download original",
        href: `/api/data-library/${encodeURIComponent(item.source.id)}/original`,
        download: true,
      });
    }
    if (/^https?:\/\//i.test(sourcePath(item.source)))
      actions.push({
        label: "Open source",
        href: sourcePath(item.source),
        external: true,
      });
    if (item.library)
      actions.push({
        label: sourcePath(item.source).startsWith("workspace-data/")
          ? "Delete dataset…"
          : "Remove connection…",
        danger: true,
        onSelect: () => requestDelete(item.source),
      });
    else if (!item.example)
      actions.push({
        label: "Manage in story",
        href: `/stories/${encodeURIComponent(item.project.id)}`,
      });
    else
      actions.push({
        label: "About this example",
        onSelect: () => showUsage(item),
      });
    return actions;
  }

  const content =
    selected && !pendingPreparationIds.includes(selected.source.id) ? (
      <DataMapViewer
        item={selected}
        preparationSummary={preparationSummary[selected.source.id]}
        key={selected.key}
        onSave={
          selected.example
            ? undefined
            : (source) => saveSource(selected, source)
        }
        onPrepare={() => requestPreparation(selected.source)}
        onDelete={
          selected.library ? () => requestDelete(selected.source) : undefined
        }
        originalDownload={
          selected.library ? downloadOriginal(selected.source) : null
        }
        onBack={() => onDatasetChange(null)}
        onOpenStory={
          selected.example || selected.library
            ? undefined
            : () => onOpenStory(selected.project.id)
        }
      />
    ) : (
      <>
        <main className="workspace-main data-workspace" id="main-content">
          <header className="data-workspace__intro">
            <div>
              <p>Your workspace</p>
              <h1>Data</h1>
              <span>
                Open uploaded datasets and connected sources on a map before
                using them in a story.
              </span>
            </div>
            <div className="data-workspace__actions">
              <div className="data-workspace__count">
                <Database size={20} />
                <strong>{items.length}</strong>
                <span>{items.length === 1 ? "source" : "sources"}</span>
              </div>
              <div className="data-workspace__add">
                <ActionButton
                  variant={addOpen ? "surface" : "solid"}
                  type="button"
                  onClick={() => openAddPanel("upload")}
                >
                  <Plus size={17} /> Add data
                </ActionButton>
              </div>
            </div>
          </header>
          {addNotice ? (
            <StatePanel
              compact
              tone="success"
              title="Dataset added"
              description={addNotice}
            />
          ) : null}
          {invalidEntries.map((entry) => (
            <StatePanel
              key={entry.id}
              compact
              tone="warning"
              title={`Unavailable dataset ${entry.id}`}
              description={entry.reason}
            />
          ))}
          {libraryError ? (
            <StatePanel
              compact
              tone="danger"
              title="Shared library unavailable"
              description={libraryError}
            />
          ) : null}
          <section
            className="workspace-projects"
            aria-labelledby="data-heading"
          >
            <header>
              <div>
                <p>Datasets and connections</p>
                <h2 id="data-heading">Your data</h2>
              </div>
              <span>Select a source to inspect it on an interactive map.</span>
            </header>
            {rawImports.length ? (
              <section aria-label="Datasets awaiting preparation">
                <h2>Datasets awaiting preparation</h2>
                {rawImports.map((item) => (
                  <div key={item.id} className="chapter-editor-fields">
                    <span>{item.label}</span>
                    <ActionButton
                      type="button"
                      variant="surface"
                      onClick={() => setActiveImport(item)}
                    >
                      Configure dataset
                    </ActionButton>
                    <a
                      href={`/api/data-library/${encodeURIComponent(item.id)}/original`}
                      download
                    >
                      Download original
                    </a>
                    <ActionButton
                      type="button"
                      variant="ghost"
                      tone="danger"
                      onClick={() => {
                        setDeleteError(null);
                        setDeleteImport(item);
                      }}
                    >
                      Delete dataset
                    </ActionButton>
                  </div>
                ))}
              </section>
            ) : null}
            {loading ? (
              <div className="data-workspace__state">
                <BrandSpinner size="md" label="Loading data library" />
                <span>Loading data library…</span>
              </div>
            ) : error && !items.length ? (
              <StatePanel
                tone="danger"
                title="Couldn’t load your data"
                description={error}
              />
            ) : items.length ? (
              <>
                {error ? (
                  <StatePanel
                    compact
                    tone="danger"
                    title="Local project data is unavailable"
                    description={`${error} Example datasets remain usable.`}
                  />
                ) : null}
                {warning ? (
                  <StatePanel
                    compact
                    tone="warning"
                    title="Some project data is unavailable"
                    description={warning}
                  />
                ) : null}
                <div className="data-list">
                  <div className="data-list__header" aria-hidden="true">
                    <span>Name</span>
                    <span>Type</span>
                    <span>Source</span>
                    <span>Used in</span>
                    <span>Actions</span>
                  </div>
                  {items.map((item) => (
                    <DataSourceRow
                      key={item.key}
                      label={item.source.label}
                      kind={item.source.kind}
                      leading={<MapTrifold size={18} />}
                      badge={
                        item.library ? (
                          <mark>
                            {pendingPreparationIds.includes(item.source.id)
                              ? "Preparing"
                              : "Shared"}
                          </mark>
                        ) : item.example ? (
                          <mark>Example</mark>
                        ) : undefined
                      }
                      delivery={
                        <>
                          {item.source.delivery === "connected" ? (
                            <CloudArrowDown size={15} />
                          ) : (
                            <Database size={15} />
                          )}
                          {sourceStorageLabel(item.source)}
                        </>
                      }
                      usage={
                        <ActionButton
                          type="button"
                          variant="ghost"
                          aria-label={`Usage of ${item.source.label}`}
                          onClick={() => showUsage(item)}
                        >
                          {owningStories(item).length}{" "}
                          {owningStories(item).length === 1
                            ? "story"
                            : "stories"}
                        </ActionButton>
                      }
                      onOpen={() =>
                        pendingPreparationIds.includes(item.source.id)
                          ? requestPreparation(item.source)
                          : onDatasetChange(item.key)
                      }
                      actions={
                        <OverflowMenu
                          label={`Actions for ${item.source.label}`}
                          actions={rowActions(item)}
                        />
                      }
                    />
                  ))}
                </div>
              </>
            ) : (
              <StatePanel
                title="Data is optional until a visualization needs it"
                description="Prose and video stories can publish without data. Add a source when you are ready to build a map or chart chapter."
                actionLabel="Add data"
                onAction={() => openAddPanel("upload")}
              />
            )}
          </section>
        </main>
        <PanelShell
          open={addOpen}
          onOpenChange={(open) => {
            if (!open && uploadActive) {
              setUploadCancelRequest((value) => value + 1);
              return;
            }
            if (!open && addPending) return;
            setAddOpen(open);
          }}
          eyebrow="Data library"
          title={
            addMode === "upload"
              ? "Upload local data"
              : "Connect a public source"
          }
        >
          <form className="workspace-data-form" onSubmit={addWorkspaceData}>
            {!uploadActive ? (
              <div
                className="workspace-data-form__modes"
                aria-label="Data source type"
              >
                <button
                  type="button"
                  className={addMode === "upload" ? "is-active" : ""}
                  aria-pressed={addMode === "upload"}
                  onClick={() => setAddMode("upload")}
                >
                  <FileArrowUp size={16} /> Upload local file
                </button>
                <button
                  type="button"
                  className={addMode === "connect" ? "is-active" : ""}
                  aria-pressed={addMode === "connect"}
                  onClick={() => setAddMode("connect")}
                >
                  <Link size={16} /> Connect source
                </button>
              </div>
            ) : null}
            {addMode === "upload" ? (
              addOpen ? (
                <DatasetUploadQueue
                  buttonLabel="Add data"
                  actionPlacement="footer"
                  onActiveChange={setUploadActive}
                  cancelRequest={uploadCancelRequest}
                  onComplete={() => {
                    setUploadActive(false);
                    setAddOpen(false);
                  }}
                  onCancelled={(removed) => {
                    for (const id of removed) removedUploadIds.current.add(id);
                    setLibrarySources((items) =>
                      items.filter((item) => !removed.includes(item.id)),
                    );
                    setRawImports((items) =>
                      items.filter((item) => !removed.includes(item.id)),
                    );
                    setPendingPreparationIds((ids) =>
                      ids.filter((id) => !removed.includes(id)),
                    );
                    setUploadActive(false);
                    setAddOpen(false);
                    setAddNotice(
                      "Upload cancelled. Files from this batch were removed.",
                    );
                  }}
                  onImported={(result) => {
                    if (result.kind === "dataset-import") {
                      setRawImports((items) => [
                        ...items.filter((item) => item.id !== result.id),
                        result,
                      ]);
                    } else {
                      setLibrarySources((items) => [
                        ...items.filter((item) => item.id !== result.id),
                        result,
                      ]);
                      if (
                        result.kind === "cog" ||
                        sourcePath(result).endsWith("/data.zip")
                      )
                        setPendingPreparationIds((ids) => [
                          ...new Set([...ids, result.id]),
                        ]);
                    }
                  }}
                  onPrepared={(source) => {
                    setLibrarySources((items) => [
                      ...items.filter((item) => item.id !== source.id),
                      source,
                    ]);
                    setRawImports((items) =>
                      items.filter((item) => item.id !== source.id),
                    );
                    setPendingPreparationIds((ids) =>
                      ids.filter((id) => id !== source.id),
                    );
                    setAddNotice(
                      `${source.label} was added to the shared workspace library.`,
                    );
                  }}
                />
              ) : null
            ) : (
              <>
                <FormField label="Public URL" required>
                  <TextInput
                    type="url"
                    value={connectedUrl}
                    placeholder="https://example.com/data.pmtiles"
                    onChange={(event) => {
                      setConnectedUrl(event.target.value);
                      setConnectionDiscovery(null);
                    }}
                  />
                </FormField>
                <div className="workspace-data-form__connection">
                  <FormField label="Format">
                    <SelectInput
                      value={connectedKind}
                      onChange={(event) =>
                        setConnectedKind(event.target.value as ConnectableKind)
                      }
                    >
                      <option value="cog">Cloud-optimized GeoTIFF</option>
                      <option value="pmtiles">PMTiles</option>
                      <option value="geoparquet">GeoParquet</option>
                      <option value="xyz">XYZ tiles</option>
                      <option value="zarr">Zarr</option>
                      <option value="trajectory">Trajectory JSON</option>
                      <option value="copc">COPC point cloud</option>
                    </SelectInput>
                  </FormField>
                  <ActionButton
                    variant="surface"
                    type="button"
                    disabled={addPending || !connectedUrl.trim()}
                    onClick={() => void inspectConnectedSource()}
                  >
                    {addPending ? "Inspecting…" : "Inspect connection"}
                  </ActionButton>
                </div>
                {connectedKind === "zarr" ? (
                  <ZarrConnectionConfiguration
                    key={
                      connectedUrl +
                      JSON.stringify(connectionDiscovery?.details)
                    }
                    discovery={connectionDiscovery}
                    onChange={setZarrConfiguration}
                  />
                ) : null}
                {connectionDiscovery ? (
                  <StatePanel
                    compact
                    tone={
                      connectionDiscovery.issues.length ? "warning" : "success"
                    }
                    title={
                      connectionDiscovery.kind === "unknown"
                        ? "Format needs confirmation"
                        : `${connectionDiscovery.kind} detected`
                    }
                    description={
                      connectionDiscovery.issues.join(" ") ||
                      "The source is reachable and ready to add."
                    }
                  />
                ) : null}
              </>
            )}
            {addError ? (
              <StatePanel
                compact
                tone="danger"
                title="Couldn’t add data"
                description={addError}
              />
            ) : null}
            <div className="workspace-data-form__submit">
              {addMode === "connect" ? (
                <ActionButton
                  variant="solid"
                  type="submit"
                  disabled={
                    addPending ||
                    !connectedUrl.trim() ||
                    (connectedKind === "zarr" && !zarrConfiguration)
                  }
                >
                  {addPending ? "Adding data…" : "Add data"}
                </ActionButton>
              ) : null}
            </div>
          </form>
        </PanelShell>
      </>
    );
  return (
    <>
      {content}
      <PanelShell
        open={!!usageItem}
        title={blockedDeletion ? "Dataset is used by stories" : "Dataset usage"}
        onOpenChange={(open) => {
          if (!open) setUsageItem(null);
        }}
      >
        {usageItem && (
          <>
            <p>
              {blockedDeletion
                ? "Remove this dataset from these stories before deleting it."
                : usageItem.example
                  ? "This is a read-only example connection. Add it to a story to customize it."
                  : "Stories containing this dataset, including sources not currently assigned to a chapter:"}
            </p>
            {owningStories(usageItem).length ? (
              <ul>
                {owningStories(usageItem).map((project) => (
                  <li key={project.id}>
                    <a href={`/stories/${encodeURIComponent(project.id)}`}>
                      {project.metadata.title}
                    </a>
                  </li>
                ))}
              </ul>
            ) : (
              !usageItem.example && <p>No stories use this dataset.</p>
            )}
            {(error || warning) && (
              <p role="alert">
                Some stories could not be loaded. Usage may be incomplete;
                deletion checks all stories again.
              </p>
            )}
          </>
        )}
      </PanelShell>
      <PanelShell
        open={!!editing}
        title="Dataset details"
        onOpenChange={(open) => {
          if (!open && !detailsSaving) setEditing(null);
        }}
        footer={
          <>
            <ActionButton
              type="button"
              variant="ghost"
              disabled={detailsSaving}
              onClick={() => setEditing(null)}
            >
              Cancel
            </ActionButton>
            <ActionButton
              type="button"
              variant="solid"
              loading={detailsSaving}
              onClick={async () => {
                if (!editing || !detailsDraft) return;
                setDetailsSaving(true);
                setDetailsError(null);
                try {
                  await saveSource(editing, detailsDraft);
                  setEditing(null);
                } catch (cause) {
                  setDetailsError(
                    cause instanceof Error
                      ? cause.message
                      : "Could not save dataset details.",
                  );
                } finally {
                  setDetailsSaving(false);
                }
              }}
            >
              Save changes
            </ActionButton>
          </>
        }
      >
        {editing?.library && (
          <div className="data-map-viewer__actions">
            {downloadOriginal(editing.source)}
            <ActionButton
              type="button"
              variant="ghost"
              tone="danger"
              disabled={detailsSaving}
              onClick={() => {
                setEditing(null);
                requestDelete(editing.source);
              }}
            >
              {sourcePath(editing.source).startsWith("workspace-data/")
                ? "Delete dataset"
                : "Remove connection"}
            </ActionButton>
          </div>
        )}
        {detailsError && <p role="alert">{detailsError}</p>}
        {detailsDraft && (
          <SourceDetailsEditor
            source={detailsDraft}
            chapterTitles={[]}
            embedded
            scopeDescription={
              editing?.library
                ? "Updates library defaults for future selections. Existing stories keep their current settings."
                : "Updates this story’s source. Chapter-specific overrides are preserved."
            }
            onChange={setDetailsDraft}
          />
        )}
      </PanelShell>
      <ConfirmDialog
        open={deleting !== null}
        title={
          deleting && !sourcePath(deleting).startsWith("workspace-data/")
            ? "Remove connection?"
            : "Delete dataset?"
        }
        description={
          deleting
            ? `Delete “${deleting.label}” from the workspace, ${sourcePath(deleting).startsWith("workspace-data/") ? "including its original and prepared files" : "removing this connection"}? This cannot be undone. Datasets used by stories cannot be deleted.`
            : ""
        }
        confirmLabel={
          deleting && !sourcePath(deleting).startsWith("workspace-data/")
            ? "Remove connection"
            : "Delete dataset"
        }
        loading={deletePending}
        error={deleteError}
        onOpenChange={(open) => {
          if (!open) setDeleting(null);
        }}
        onConfirm={async () => {
          if (!deleting) return;
          setDeletePending(true);
          setDeleteError(null);
          try {
            await deleteWorkspaceData(deleting.id);
            setLibrarySources((current) =>
              current.filter((source) => source.id !== deleting.id),
            );
            setPendingPreparationIds((current) =>
              current.filter((id) => id !== deleting.id),
            );
            setPreparations((current) => {
              const next = { ...current };
              delete next[deleting.id];
              return next;
            });
            if (selectedDatasetId === `library:${deleting.id}`)
              onDatasetChange(null);
            setDeleting(null);
          } catch (cause) {
            setDeleteError(
              cause instanceof Error
                ? cause.message
                : "Could not delete this dataset.",
            );
          } finally {
            setDeletePending(false);
          }
        }}
      />
      <ConfirmDialog
        error={deleteError}
        loading={deletePending}
        open={!!deleteImport}
        onOpenChange={(open) => {
          if (!open) setDeleteImport(null);
        }}
        title="Delete dataset?"
        description="This removes the managed original and any incomplete preparation."
        confirmLabel="Delete dataset"
        onConfirm={async () => {
          if (!deleteImport) return;
          setDeletePending(true);
          setDeleteError(null);
          try {
            await deleteWorkspaceData(deleteImport.id);
            setRawImports((items) =>
              items.filter((item) => item.id !== deleteImport.id),
            );
            setDeleteImport(null);
          } catch (e) {
            setDeleteError(
              e instanceof Error ? e.message : "Could not delete dataset",
            );
          } finally {
            setDeletePending(false);
          }
        }}
      />
      {activeImport ? (
        <WorkspaceImport
          key={activeImport.id}
          item={activeImport}
          onClose={() => setActiveImport(null)}
          onUpdated={(item) => {
            setRawImports((items) =>
              items.map((old) => (old.id === item.id ? item : old)),
            );
            setActiveImport(item);
          }}
          onPrepared={(source) => {
            setLibrarySources((items) => [
              ...items.filter((item) => item.id !== source.id),
              source,
            ]);
            setRawImports((items) =>
              items.filter((item) => item.id !== source.id),
            );
            setActiveImport(null);
            setAddNotice(`${source.label} is ready to use.`);
          }}
        />
      ) : null}
      {Object.values(preparations).map(({ source, openRequest }) => (
        <WorkspaceRasterPreparation
          key={source.id}
          source={source}
          openRequest={openRequest}
          onPrepared={(prepared) => {
            setLibrarySources((current) => [
              ...current.filter((item) => item.id !== prepared.id),
              prepared,
            ]);
            setPreparations((current) => {
              const next = { ...current };
              delete next[source.id];
              return next;
            });
            setPendingPreparationIds((current) =>
              current.filter((id) => id !== source.id),
            );
            const optimized = /\/prepared\.(tif|pmtiles)$/.test(
              sourcePath(prepared),
            );
            if (optimized && source.sizeBytes && prepared.sizeBytes) {
              const text = `Original ${formatDatasetBytes(source.sizeBytes)} → map copy ${formatDatasetBytes(prepared.sizeBytes)}. Original file preserved.`;
              setPreparationSummary((current) => ({
                ...current,
                [prepared.id]: text,
              }));
            }
            setAddNotice(
              optimized
                ? `${prepared.label} is ready to use.${source.sizeBytes && prepared.sizeBytes ? ` Original ${formatDatasetBytes(source.sizeBytes)} → map copy ${formatDatasetBytes(prepared.sizeBytes)}.` : ""}`
                : `${prepared.label} is using the original file without optimization.`,
            );
            if (selectedDatasetId === `library:${source.id}`)
              onDatasetChange(`library:${prepared.id}`);
          }}
        />
      ))}
    </>
  );
}

function DataMapViewer({
  item,
  preparationSummary,
  onBack,
  onOpenStory,
  onSave,
  onPrepare,
  onDelete,
  originalDownload,
}: {
  item: DataItem;
  preparationSummary?: string;
  onPrepare: () => void;
  onDelete?: () => void;
  originalDownload?: import("react").ReactNode;
  onSave?: (source: ProjectSource) => Promise<void>;
  onBack: () => void;
  onOpenStory?: () => void;
}) {
  const [draft, setDraft] = useState<ProjectSource | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const sourceChapter = item.project.chapters.find(
    (chapter) =>
      "sourceId" in chapter &&
      chapter.sourceId === item.source.id &&
      (chapter.type === "map" || chapter.type === "scrolly"),
  );
  const camera =
    sourceChapter &&
    (sourceChapter.type === "map" || sourceChapter.type === "scrolly")
      ? sourceChapter.camera
      : defaultCamera;
  const compiled = useMemo(() => {
    if (item.source.kind === "csv") return { manifest: null, error: null };
    try {
      return {
        manifest: compileProject({
          ...item.project,
          chapters: [
            {
              id: `data-view-${item.source.id}`,
              type: "map",
              title: item.source.label,
              narrative: "",
              sourceId: item.source.id,
              camera,
            },
          ],
        }),
        error: null,
      };
    } catch (cause) {
      return {
        manifest: null,
        error:
          cause instanceof Error
            ? cause.message
            : "This source could not be prepared for the map viewer.",
      };
    }
  }, [item, camera]);
  const baseAsset = compiled.manifest?.assets.find(
    (asset) => asset.id === item.source.id,
  );
  const [opacity, setOpacity] = useState(
    baseAsset?.presentation.opacity ?? 0.85,
  );
  const [colorRampAvailable, setColorRampAvailable] = useState(false);
  const [colormap, setColormap] = useState(
    baseAsset?.presentation.colormap ?? "viridis",
  );
  const asset = baseAsset
    ? {
        ...baseAsset,
        href: assetHref(item, baseAsset),
        presentation: { ...baseAsset.presentation, opacity, colormap },
      }
    : null;
  const chapter = {
    id: `data-view-${item.source.id}`,
    type: "map" as const,
    title: item.source.label,
    narrative: "",
    assetId: item.source.id,
    overlayAssetIds: [],
    transition: "instant" as const,
    camera,
  };

  return (
    <main className="data-map-viewer" id="main-content">
      <header className="data-map-viewer__bar">
        <ActionButton variant="ghost" type="button" onClick={onBack}>
          <ArrowLeft size={17} /> Back to data
        </ActionButton>
        <div>
          <strong>{item.source.label}</strong>
          <span>
            {item.source.kind} · {sourceStorageLabel(item.source)}
            {item.source.delivery === "connected"
              ? " · network required"
              : ""}{" "}
            · {item.project.metadata.title}
          </span>
        </div>
        {onOpenStory ? (
          <ActionButton variant="surface" type="button" onClick={onOpenStory}>
            Open story
          </ActionButton>
        ) : (
          <span className="data-map-viewer__example">
            {item.library ? "Shared workspace data" : "Example dataset"}
          </span>
        )}
      </header>
      <div className="data-map-viewer__body">
        <aside className="data-map-viewer__panel">
          <p className="data-map-viewer__eyebrow">Map controls</p>
          <h2>{item.source.label}</h2>
          {onSave && (
            <div className="data-map-viewer__actions">
              <ActionButton
                variant="surface"
                type="button"
                onClick={() => {
                  setDraft(item.source);
                  setSaveError(null);
                }}
              >
                Edit details
              </ActionButton>
            </div>
          )}
          {item.library &&
          item.source.kind === "cog" &&
          item.source.locator.startsWith("workspace-data/") &&
          !item.source.locator.endsWith("/prepared.tif") ? (
            <div className="data-map-viewer__actions">
              <ActionButton variant="surface" type="button" onClick={onPrepare}>
                Prepare faster map copy
              </ActionButton>
            </div>
          ) : null}
          <PanelShell
            open={draft !== null}
            title="Dataset details"
            onOpenChange={(open) => {
              if (!open && !saving) setDraft(null);
            }}
            footer={
              <>
                <ActionButton
                  variant="ghost"
                  disabled={saving}
                  onClick={() => setDraft(null)}
                >
                  Cancel
                </ActionButton>
                <ActionButton
                  variant="solid"
                  disabled={saving}
                  onClick={async () => {
                    if (!draft || !onSave) return;
                    setSaving(true);
                    setSaveError(null);
                    try {
                      await onSave(draft);
                      setDraft(null);
                      setOpacity(draft.presentation?.opacity ?? 0.85);
                      setColormap(draft.presentation?.colormap ?? "viridis");
                    } catch (cause) {
                      setSaveError(
                        cause instanceof Error
                          ? cause.message
                          : "Could not save dataset details.",
                      );
                    } finally {
                      setSaving(false);
                    }
                  }}
                >
                  {saving ? "Saving…" : "Save changes"}
                </ActionButton>
              </>
            }
          >
            {originalDownload}
            {onDelete ? (
              <ActionButton
                type="button"
                variant="ghost"
                tone="danger"
                disabled={saving}
                onClick={() => {
                  setDraft(null);
                  onDelete();
                }}
              >
                Delete dataset
              </ActionButton>
            ) : null}
            {saveError && <p role="alert">{saveError}</p>}
            {draft && (
              <SourceDetailsEditor
                source={draft}
                chapterTitles={[]}
                embedded
                scopeDescription={
                  item.library
                    ? "Updates library defaults for future selections. Existing stories keep their current settings."
                    : "Updates this story’s source. Chapter-specific overrides are preserved."
                }
                onChange={setDraft}
              />
            )}
          </PanelShell>
          {item.source.kind !== "csv" ? (
            <label>
              Layer opacity
              <input
                type="range"
                min="0"
                max="1"
                step="0.05"
                value={opacity}
                onChange={(event) => setOpacity(Number(event.target.value))}
              />
              <small>{Math.round(opacity * 100)}%</small>
            </label>
          ) : null}
          {item.source.kind === "cog" && colorRampAvailable ? (
            <FormField label="Color ramp">
              <SelectInput
                value={colormap}
                onChange={(event) =>
                  setColormap(event.target.value as typeof colormap)
                }
              >
                <option value="viridis">Viridis</option>
                <option value="magma">Magma</option>
                <option value="terrain">Terrain</option>
                <option value="grayscale">Grayscale</option>
              </SelectInput>
            </FormField>
          ) : null}
          {item.source.attribution ? (
            <small className="data-map-viewer__attribution">
              {item.source.attribution}
            </small>
          ) : null}
          <div className="data-map-viewer__file-info">
            <CollapsibleSection
              title="Dataset information"
              description="File details, source information and downloads"
            >
              <dl>
                <div>
                  <dt>Format</dt>
                  <dd>{item.source.kind}</dd>
                </div>
                <div>
                  <dt>Storage</dt>
                  <dd>{sourceStorageLabel(item.source)}</dd>
                </div>
                <div>
                  <dt>Used by</dt>
                  <dd>
                    {item.usedBy} {item.library ? "stories" : "chapters"}
                  </dd>
                </div>
              </dl>
              <dl className="data-map-viewer__provenance">
                <div>
                  <dt>Publisher</dt>
                  <dd>{item.source.provenance.publisher ?? "Not provided"}</dd>
                </div>
                <div>
                  <dt>Data updated</dt>
                  <dd>
                    {item.source.provenance.dataUpdatedAt ?? "Not provided"}
                  </dd>
                </div>
                <div>
                  <dt>License</dt>
                  <dd>
                    {item.source.provenance.licenseName ?? "Not provided"}
                  </dd>
                </div>
                {item.source.provenance.spatialCoverage ? (
                  <div>
                    <dt>Spatial coverage</dt>
                    <dd>{item.source.provenance.spatialCoverage}</dd>
                  </div>
                ) : null}
              </dl>
              {preparationSummary ? (
                <Text
                  color="fg.muted"
                  fontSize="sm"
                  mb="3"
                  className="dataset-import__summary"
                >
                  {preparationSummary}
                </Text>
              ) : null}
              {originalDownload}
            </CollapsibleSection>
          </div>
        </aside>
        <section
          className="data-map-viewer__map story-map-theme"
          aria-label="Dataset map"
        >
          {item.source.kind === "csv" ? (
            <div className="data-workspace__state">
              This table is ready for chart chapters. Add it to a story to build
              a chart; it has no map geometry.
            </div>
          ) : asset ? (
            <Suspense
              fallback={
                <div className="data-workspace__state">
                  <BrandSpinner size="md" label="Opening map" />
                  <span>Opening map…</span>
                </div>
              }
            >
              <MapChapter
                chapter={chapter}
                asset={asset}
                basemapStyle={item.project.basemap.styleUrl}
                onColorRampAvailable={setColorRampAvailable}
                autoFit
                scrollZoom
              />
            </Suspense>
          ) : (
            <div className="data-workspace__state data-workspace__state--error">
              {compiled.error ??
                "This source could not be prepared for the map viewer."}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}

function exampleDataItem(example: ExampleConnection): DataItem {
  const common = {
    id: example.id,
    label: example.title,
    locator: example.locator,
    attribution: example.attribution,
    sizeBytes: null,
    delivery: "connected" as const,
    provenance: createDefaultSourceProvenance(),
  };
  const source: ProjectSource =
    example.kind === "pmtiles"
      ? {
          ...common,
          kind: "pmtiles",
          tileType: example.tileType ?? "vector",
        }
      : example.kind === "zarr"
        ? {
            ...common,
            kind: "zarr",
            variable: String(example.config?.variable ?? "data"),
            selection:
              (example.config?.selection as Record<string, number>) ?? {},
            timeDimension:
              (example.config?.timeDimension as string | null) ?? null,
            timesteps:
              (example.config?.timesteps as Array<{
                label: string;
                index: number;
              }>) ?? [],
            geozarr:
              (example.config?.geozarr as Extract<
                ProjectSource,
                { kind: "zarr" }
              >["geozarr"]) ?? null,
          }
        : example.kind === "trajectory"
          ? { ...common, kind: "trajectory", trailLength: 600 }
          : example.kind === "copc"
            ? {
                ...common,
                kind: "copc",
                colorMode: "elevation",
                pointSize: 2,
              }
            : { ...common, kind: example.kind };
  const project: StoryProject = {
    schema: "earth-stories/project/v4",
    artworkScenes: [],
    id: `catalog-${example.id}`,
    metadata: {
      title: example.title,
      description: example.description,
      author: "Development Seed",
      created: "2026-08-06T00:00:00.000Z",
      updated: "2026-08-06T00:00:00.000Z",
    },
    basemap: {
      id: "carto-positron",
      label: "CARTO Positron",
      styleUrl: "https://basemaps.cartocdn.com/gl/positron-gl-style/style.json",
      attribution: "© OpenStreetMap contributors © CARTO",
    },
    publication: {
      profile: "connected",
      theme: "cng",
      offlineBasemap: { mode: "neutral" },
    },
    sources: [source],
    dataAssets: [],
    chapters: [
      {
        id: `map-${example.id}`,
        type: "map",
        title: example.title,
        narrative: example.description,
        sourceId: source.id,
        camera: example.camera,
      },
    ],
  };
  return {
    key: `catalog:${example.id}`,
    project,
    source,
    usedBy: 0,
    example: true,
  };
}

function sourceStorageLabel(source: ProjectSource) {
  return sourcePath(source).startsWith("workspace-data/")
    ? "Shared local file"
    : /^https?:\/\//i.test(sourcePath(source))
      ? "Web connection"
      : "Local file";
}
function libraryDataItem(source: ProjectSource): DataItem {
  return {
    key: `library:${source.id}`,
    source,
    library: true,
    example: false,
    usedBy: 0,
    project: {
      schema: "earth-stories/project/v4",
      artworkScenes: [],
      id: "library-preview",
      metadata: {
        title: "Workspace library",
        description: "",
        author: null,
        created: "1970-01-01T00:00:00.000Z",
        updated: "1970-01-01T00:00:00.000Z",
      },
      basemap: {
        id: "carto-positron",
        label: "CARTO Positron",
        styleUrl:
          "https://basemaps.cartocdn.com/gl/positron-gl-style/style.json",
        attribution: "© OpenStreetMap contributors © CARTO",
      },
      publication: {
        profile: "connected",
        theme: "cng",
        offlineBasemap: { mode: "neutral" },
      },
      sources: [source],
      dataAssets: [],
      chapters: [],
    },
  };
}
