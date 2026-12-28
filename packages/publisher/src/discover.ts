import { authorizedFetch } from "./remote-fetch.js";
import { validateRemoteUrl } from "./remote-url.js";
import { PMTiles, type Source } from "pmtiles";

export type DiscoveredSourceKind =
  | "cog"
  | "pmtiles"
  | "geoparquet"
  | "xyz"
  | "zarr"
  | "trajectory"
  | "copc"
  | "unknown";

export interface RemoteSourceDiscovery {
  url: string;
  kind: DiscoveredSourceKind;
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

type RemoteFetcher = (input: string, init?: RequestInit) => Promise<Response>;
const DISCOVERY_TIMEOUT_MS = 15_000;
const MAX_METADATA_BYTES = 8 * 1024 * 1024;

async function withDiscoveryTimeout<T>(
  fetcher: RemoteFetcher,
  input: string,
  init: RequestInit,
  consume: (response: Response) => Promise<T>,
): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), DISCOVERY_TIMEOUT_MS);
  const signal = init.signal
    ? AbortSignal.any([init.signal, controller.signal])
    : controller.signal;
  try {
    return await consume(await fetcher(input, { ...init, signal }));
  } finally {
    clearTimeout(timer);
  }
}

async function readBounded(response: Response, maxBytes: number) {
  if (!response.body) return new Uint8Array();
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > maxBytes)
        throw new Error("Remote discovery response exceeded the size limit.");
      chunks.push(value);
    }
  } finally {
    await reader.cancel().catch(() => undefined);
  }
  const output = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    output.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return output;
}

class AuthorizedPmtilesSource implements Source {
  constructor(
    private readonly url: string,
    private readonly fetcher: RemoteFetcher,
  ) {}
  getKey() {
    return this.url;
  }
  async getBytes(offset: number, length: number) {
    return withDiscoveryTimeout(
      this.fetcher,
      this.url,
      { headers: { range: `bytes=${offset}-${offset + length - 1}` } },
      async (response) => {
        if (!response.ok)
          throw new Error(`PMTiles range request failed (${response.status}).`);
        const data = await readBounded(response, Math.max(length, 65_536));
        return {
          data: data.buffer as ArrayBuffer,
          etag: response.headers.get("etag") ?? undefined,
          expires: response.headers.get("expires") ?? undefined,
          cacheControl: response.headers.get("cache-control") ?? undefined,
        };
      },
    );
  }
}

async function discoverPmtiles(url: string, fetcher: RemoteFetcher) {
  const archive = new PMTiles(new AuthorizedPmtilesSource(url, fetcher));
  const [header, rawMetadata] = await Promise.all([
    archive.getHeader(),
    archive.getMetadata(),
  ]);
  const metadata = rawMetadata as {
    vector_layers?: Array<{ id?: unknown }>;
  };
  return {
    minZoom: header.minZoom,
    maxZoom: header.maxZoom,
    sourceLayers: (metadata.vector_layers ?? []).flatMap((layer) =>
      typeof layer.id === "string" ? [layer.id] : [],
    ),
  };
}

async function discoverZarr(url: URL, fetcher: RemoteFetcher) {
  const base = new URL(url.href);
  base.pathname = base.pathname.replace(/\/$/, "") + "/";
  let cors = false;
  async function metadata(name: string): Promise<Record<string, any> | null> {
    const target = new URL(base.href);
    target.pathname += name;
    return withDiscoveryTimeout(
      fetcher,
      target.href,
      { headers: { origin: "http://127.0.0.1:5173" } },
      async (response) => {
        if (!response.ok) {
          await response.body?.cancel();
          return null;
        }
        const header = response.headers.get("access-control-allow-origin");
        cors ||= header === "*" || header?.includes("127.0.0.1") === true;
        const bytes = await readBounded(response, MAX_METADATA_BYTES);
        return JSON.parse(new TextDecoder().decode(bytes));
      },
    );
  }
  function variable(
    name: string,
    array: Record<string, any>,
    attributes: Record<string, unknown> = {},
  ) {
    const dimensions = array.dimension_names ?? attributes._ARRAY_DIMENSIONS;
    return {
      name,
      dimensions: Array.isArray(dimensions)
        ? dimensions.filter((v): v is string => typeof v === "string")
        : [],
      shape: Array.isArray(array.shape)
        ? array.shape.filter(
            (v): v is number => Number.isSafeInteger(v) && v >= 0,
          )
        : [],
      dataType:
        typeof (array.data_type ?? array.dtype) === "string"
          ? (array.data_type ?? array.dtype)
          : undefined,
      attributes,
    };
  }
  const consolidated = await metadata(".zmetadata");
  if (consolidated?.metadata) {
    const entries = Object.entries(consolidated.metadata) as [
      string,
      Record<string, any>,
    ][];
    const variables = entries
      .filter(([key]) => key.endsWith("/.zarray") || key === ".zarray")
      .slice(0, 512)
      .map(([key, value]) => {
        const name = key === ".zarray" ? "/" : key.slice(0, -8);
        return variable(
          name,
          value,
          consolidated.metadata[name === "/" ? ".zattrs" : `${name}/.zattrs`] ??
            {},
        );
      });
    return { variables, cors };
  }
  const v3 = await metadata("zarr.json");
  if (v3?.node_type === "array")
    return { variables: [variable("/", v3, v3.attributes ?? {})], cors };
  if (v3?.consolidated_metadata?.metadata) {
    const variables = Object.entries(v3.consolidated_metadata.metadata)
      .filter(([, value]) => (value as any)?.node_type === "array")
      .slice(0, 512)
      .map(([name, value]) =>
        variable(name, value as any, (value as any).attributes ?? {}),
      );
    return { variables, cors };
  }
  const v2 = await metadata(".zarray");
  if (v2)
    return {
      variables: [variable("/", v2, (await metadata(".zattrs")) ?? {})],
      cors,
    };
  return { variables: [], cors };
}

function detectKind(
  url: URL,
  contentType: string | null,
): DiscoveredSourceKind {
  const value = `${url.pathname}${url.search}`.toLowerCase();
  if (/\{z\}.*\{x\}.*\{y\}|\{z\}.*\{y\}.*\{x\}/.test(value)) return "xyz";
  if (value.includes(".pmtiles")) return "pmtiles";
  if (value.includes(".copc.laz")) return "copc";
  if (value.includes(".parquet") || contentType?.includes("parquet"))
    return "geoparquet";
  if (value.includes(".zarr")) return "zarr";
  if (/\.tiff?(?:$|[?#])/.test(value) || contentType?.includes("tiff"))
    return "cog";
  if (value.includes("trips.json") || value.includes("trajectory"))
    return "trajectory";
  return "unknown";
}

export async function discoverRemoteSource(
  input: string,
  fetcher: RemoteFetcher = authorizedFetch,
  hint?: "zarr",
): Promise<RemoteSourceDiscovery> {
  const url = validateRemoteUrl(input);
  const kind = hint ?? detectKind(url, null);
  if (kind === "xyz")
    return {
      url: url.href,
      kind,
      contentType: null,
      sizeBytes: null,
      cors: true,
      byteRanges: false,
      reachable: true,
      issues: [],
      details: {},
    };
  const response = await withDiscoveryTimeout(
    fetcher,
    url.href,
    { headers: { range: "bytes=0-16383", origin: "http://127.0.0.1:5173" } },
    async (value) => {
      await value.body?.cancel();
      return value;
    },
  );
  const contentType = response.headers.get("content-type");
  const detectedKind = hint ?? detectKind(url, contentType);
  const contentRange = response.headers.get("content-range");
  const rangeSize = contentRange?.match(/\/(\d+)$/)?.[1];
  const contentLength = response.headers.get("content-length");
  const rawSize = rangeSize ?? contentLength;
  const sizeBytes = rawSize === null ? Number.NaN : Number(rawSize);
  const corsHeader = response.headers.get("access-control-allow-origin");
  let cors = corsHeader === "*" || corsHeader?.includes("127.0.0.1") === true;
  const byteRanges =
    response.status === 206 ||
    response.headers.get("accept-ranges")?.toLowerCase() === "bytes";
  const issues: string[] = [];
  if (!response.ok) issues.push(`The server returned HTTP ${response.status}.`);
  if (!cors) issues.push("Browser CORS access was not confirmed.");
  if (
    ["cog", "pmtiles", "geoparquet", "copc"].includes(detectedKind) &&
    !byteRanges
  )
    issues.push("Byte-range access was not confirmed.");
  if (detectedKind === "unknown")
    issues.push("Earth Stories could not identify this URL's data format.");
  let reachable = response.ok;
  let details: RemoteSourceDiscovery["details"] = {};
  if (response.ok && byteRanges && detectedKind === "pmtiles") {
    try {
      details = await discoverPmtiles(url.href, fetcher);
    } catch {
      issues.push("PMTiles metadata could not be read.");
    }
  } else if (detectedKind === "zarr") {
    try {
      const found = await discoverZarr(url, fetcher);
      details = { variables: found.variables };
      if (found.variables.length) {
        reachable = true;
        cors = found.cors;
        const index = issues.findIndex((issue) =>
          issue.startsWith("The server returned HTTP"),
        );
        if (index >= 0) issues.splice(index, 1);
        if (cors) {
          const c = issues.indexOf("Browser CORS access was not confirmed.");
          if (c >= 0) issues.splice(c, 1);
        }
      }
      if (!details.variables?.length)
        issues.push(
          "No variables discovered. Enter the direct array URL for a nonconsolidated store.",
        );
    } catch {
      issues.push("Zarr metadata could not be read.");
    }
  }
  return {
    url: url.href,
    kind: detectedKind,
    contentType,
    sizeBytes: Number.isFinite(sizeBytes) ? sizeBytes : null,
    cors,
    byteRanges,
    reachable,
    issues,
    details,
  };
}
