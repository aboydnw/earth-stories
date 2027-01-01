import {
  access,
  mkdtemp,
  mkdir,
  readFile,
  readdir,
  readlink,
  realpath,
  rename,
  rm,
  symlink,
  writeFile,
} from "node:fs/promises";
import { request as httpRequest, type Server } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ProjectStore } from "@earth-stories/project-store";
import { resolveLocalServiceConfig, type CredentialStore } from "./config.js";
import { ConversionJobs } from "./conversion-jobs.js";
import type { ConversionRuntime } from "./conversion-runtime.js";
import { PagesJobs } from "./pages-jobs.js";

const temporaryDirectories: string[] = [];
const credentials: CredentialStore = {
  read: async () => null,
  write: async () => undefined,
  clear: async () => undefined,
};

async function setup(
  options: {
    limits?: { maxBodyBytes?: number };
    capabilityToken?: string | null;
    editorFiles?: Record<string, string>;
  } = {},
) {
  const root = await mkdtemp(join(tmpdir(), "earth-stories-server-"));
  temporaryDirectories.push(root);
  const viewerDirectory = join(root, "viewer");
  const projectsDirectory = join(root, "projects");
  await mkdir(viewerDirectory);
  const editorDirectory = options.editorFiles
    ? join(root, "release.01234567-editor", "editor")
    : null;
  if (editorDirectory) {
    await mkdir(editorDirectory, { recursive: true });
    for (const [path, contents] of Object.entries(options.editorFiles ?? {})) {
      const target = join(editorDirectory, path);
      await mkdir(join(target, ".."), { recursive: true });
      await writeFile(target, contents);
    }
  }
  const config = await resolveLocalServiceConfig({
    host: "127.0.0.1",
    port: 0,
    projectsDirectory,
    viewerDirectory,
    editorDirectory,
    conversion: {
      pixiExecutable: join(root, "pixi"),
      manifestDirectory: join(root, "manifest"),
      workerDirectory: join(root, "worker"),
      pixiHome: null,
    },
    credentials,
    capabilityToken: options.capabilityToken ?? null,
    limits: options.limits,
  });
  const store = new ProjectStore(projectsDirectory);
  await store.initialize();
  const jobs = {
    conversion: new ConversionJobs(store, {
      execute: async () => undefined,
    } as unknown as ConversionRuntime),
    pages: new PagesJobs(store, { viewerDirectory }),
  };
  return { config, store, jobs, root, editorDirectory };
}

async function listen(server: Server) {
  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });
  const address = server.address();
  if (!address || typeof address === "string") throw new Error("not bound");
  return address.port;
}

async function descriptorFor(path: string): Promise<string | null> {
  const expected = await realpath(path);
  for (const descriptor of await readdir("/proc/self/fd")) {
    const link = `/proc/self/fd/${descriptor}`;
    const target = await readlink(link).catch(() => null);
    if (target === expected) return link;
  }
  return null;
}

async function waitUntil(
  predicate: () => Promise<boolean>,
  timeoutMs = 500,
): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (!(await predicate())) {
    if (Date.now() >= deadline) throw new Error("condition not reached");
    await new Promise((resolve) => setTimeout(resolve, 5));
  }
}

afterEach(async () => {
  await Promise.all(
    temporaryDirectories
      .splice(0)
      .map((directory) => rm(directory, { recursive: true, force: true })),
  );
});

describe("createLocalServer", () => {
  it("imports without opening a port or creating a directory", async () => {
    const projectsDirectory = join(
      tmpdir(),
      `earth-stories-import-${crypto.randomUUID()}`,
    );
    const previous = process.env.EARTH_STORIES_PROJECTS_DIR;
    process.env.EARTH_STORIES_PROJECTS_DIR = projectsDirectory;
    const before = process
      .getActiveResourcesInfo()
      .filter((resource) => /TCPServer/i.test(resource));
    try {
      await import(
        /* @vite-ignore */ new URL("./server.js?import-safe", import.meta.url)
          .href
      );
      await import(
        /* @vite-ignore */ new URL("./config.js?import-safe", import.meta.url)
          .href
      );
      await import(
        /* @vite-ignore */ new URL(
          "./conversion-runtime.js?import-safe",
          import.meta.url,
        ).href
      );
      await import(
        /* @vite-ignore */ new URL(
          "./credentials.js?import-safe",
          import.meta.url,
        ).href
      );
      await import(
        /* @vite-ignore */ new URL(
          "./github-auth.js?import-safe",
          import.meta.url,
        ).href
      );
      await import(
        /* @vite-ignore */ new URL(
          "./runtime.js?public-import-safe",
          import.meta.url,
        ).href
      );
      await import(
        /* @vite-ignore */ new URL(
          "./standalone.js?import-safe",
          import.meta.url,
        ).href
      );
      await import(
        /* @vite-ignore */ new URL("./index.js?import-safe", import.meta.url)
          .href
      );
    } finally {
      if (previous === undefined) delete process.env.EARTH_STORIES_PROJECTS_DIR;
      else process.env.EARTH_STORIES_PROJECTS_DIR = previous;
    }
    const after = process
      .getActiveResourcesInfo()
      .filter((resource) => /TCPServer/i.test(resource));
    expect(after).toHaveLength(before.length);
    await expect(access(projectsDirectory)).rejects.toThrow();
  });

  it("uses the actual bound port when parsing request URLs", async () => {
    const { config, store, jobs } = await setup();
    const { createLocalServer } = await import("./server.js");
    const server = createLocalServer(store, config, jobs);
    const port = await listen(server);
    try {
      const response = await fetch(`http://127.0.0.1:${port}/health`);
      expect(response.status).toBe(200);
      expect(await response.json()).toEqual({
        status: "ready",
        projectsDirectory: store.root,
      });
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });

  it("preserves the body-limit boundary with injected limits", async () => {
    const { config, store, jobs } = await setup({
      limits: { maxBodyBytes: 12 },
    });
    const { createLocalServer } = await import("./server.js");
    const server = createLocalServer(store, config, jobs);
    const port = await listen(server);
    try {
      const accepted = await fetch(`http://127.0.0.1:${port}/api/discover`, {
        method: "POST",
        headers: { origin: `http://127.0.0.1:${port}` },
        body: "123456789012",
      });
      expect(await accepted.json()).toEqual({
        error: expect.not.stringContaining("too large"),
      });
      const rejected = await fetch(`http://127.0.0.1:${port}/api/discover`, {
        method: "POST",
        headers: { origin: `http://127.0.0.1:${port}` },
        body: "1234567890123",
      });
      expect(await rejected.json()).toEqual({
        error: "Request body is too large",
      });
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });

  it("preserves the JSON 404 boundary when editor serving is disabled", async () => {
    const { config, store, jobs } = await setup();
    const { createLocalServer } = await import("./server.js");
    const server = createLocalServer(store, config, jobs);
    const port = await listen(server);
    try {
      const response = await fetch(`http://127.0.0.1:${port}/`);
      expect(response.status).toBe(404);
      expect(response.headers.get("content-type")).toBe(
        "application/json; charset=utf-8",
      );
      expect(await response.text()).toBe('{"error":"Not found"}\n');
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });

  it("serves editor MIME types and falls back only for extensionless SPA routes", async () => {
    const { config, store, jobs } = await setup({
      editorFiles: {
        "index.html": "<main>editor shell</main>",
        "assets/app.01234567.js": "export const answer = 42;",
        "assets/theme.css": "body { color: green; }",
        "assets/brand.woff2": "font",
      },
    });
    const { createLocalServer } = await import("./server.js");
    const server = createLocalServer(store, config, jobs);
    const port = await listen(server);
    try {
      const script = await fetch(
        `http://127.0.0.1:${port}/assets/app.01234567.js`,
      );
      expect(script.status).toBe(200);
      expect(script.headers.get("content-type")).toBe(
        "text/javascript; charset=utf-8",
      );
      expect(await script.text()).toBe("export const answer = 42;");

      const font = await fetch(`http://127.0.0.1:${port}/assets/brand.woff2`);
      expect(font.headers.get("content-type")).toBe("font/woff2");

      const spa = await fetch(`http://127.0.0.1:${port}/stories/new`);
      expect(spa.status).toBe(200);
      expect(spa.headers.get("content-type")).toBe("text/html; charset=utf-8");
      expect(await spa.text()).toBe("<main>editor shell</main>");

      const extensionMiss = await fetch(
        `http://127.0.0.1:${port}/assets/missing.js`,
      );
      expect(extensionMiss.status).toBe(404);
      expect(extensionMiss.headers.get("content-type")).toBe(
        "text/plain; charset=utf-8",
      );
      expect(await extensionMiss.text()).toBe("Not found\n");
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });

  it("keeps unmatched API routes JSON even when an editor is configured", async () => {
    const { config, store, jobs } = await setup({
      editorFiles: { "index.html": "not an API response" },
    });
    const { createLocalServer } = await import("./server.js");
    const server = createLocalServer(store, config, jobs);
    const port = await listen(server);
    try {
      for (const path of [
        "/api",
        "/api/not-a-route",
        "/api%2fprojects",
        "/api%2Fnot-a-route",
        "/%61pi%2fnot-a-route",
      ]) {
        const response = await fetch(`http://127.0.0.1:${port}${path}`);
        expect(response.status).toBe(404);
        expect(response.headers.get("content-type")).toBe(
          "application/json; charset=utf-8",
        );
        expect(await response.text()).toBe('{"error":"Not found"}\n');
      }
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });

  it("treats only the API path segment as API and gives real API routes precedence", async () => {
    const { config, store, jobs } = await setup({
      editorFiles: {
        "index.html": "editor shell",
        "api/projects": "must not shadow the API",
      },
    });
    const { createLocalServer } = await import("./server.js");
    const server = createLocalServer(store, config, jobs);
    const port = await listen(server);
    try {
      const api = await fetch(`http://127.0.0.1:${port}/api/projects`);
      expect(api.headers.get("content-type")).toBe(
        "application/json; charset=utf-8",
      );
      expect(await api.json()).toEqual([]);

      const nonApi = await fetch(`http://127.0.0.1:${port}/apiary`);
      expect(nonApi.status).toBe(200);
      expect(await nonApi.text()).toBe("editor shell");
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });

  it("rejects encoded traversal and symlinks escaping the editor root without leaking paths", async () => {
    const { config, store, jobs, root, editorDirectory } = await setup({
      editorFiles: { "index.html": "editor" },
    });
    const secret = join(root, "secret.txt");
    await writeFile(secret, "outside secret");
    await symlink(secret, join(editorDirectory!, "leak.txt"));
    await symlink(secret, join(editorDirectory!, "leak"));
    const { createLocalServer } = await import("./server.js");
    const server = createLocalServer(store, config, jobs);
    const port = await listen(server);
    try {
      for (const path of [
        "/leak.txt",
        "/leak",
        "/..%2fsecret.txt",
        "/%2e%2e%2fsecret.txt",
        "/%2e%2e%2fsecret",
        "/%252e%252e%252fsecret",
        "/%25252e%25252e%25252fsecret",
      ]) {
        const response = await fetch(`http://127.0.0.1:${port}${path}`);
        expect(response.status).toBe(404);
        const body = await response.text();
        expect(body).toBe("Not found\n");
        expect(body).not.toContain(root);
        expect(body).not.toContain("outside secret");
      }
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });

  it("supports ranges, validators, HEAD, and editor cache policy", async () => {
    const { config, store, jobs } = await setup({
      editorFiles: {
        "index.html": "editor shell",
        "assets/app.01234567.js": "0123456789",
        "assets/index-cNtA-444.js": "vite hash with hyphen",
        "assets/GeoParquetOverlay-HsoHMYXt.js": "vite mixed-case hash",
        "assets/editor-style.css": "declared css",
        "assets/editor-logo.svg": "declared asset",
        "assets/editor-settings.js": "ordinary hyphenated name",
        "assets/index-ZZZZ9999.js": "undeclared vite-looking name",
        "assets/readme.txt": "ordinary",
        ".vite/manifest.json": JSON.stringify({
          "index.html": {
            file: "assets/index-cNtA-444.js",
            css: ["assets/editor-style.css"],
            assets: ["assets/editor-logo.svg"],
            imports: ["_GeoParquetOverlay.ts"],
          },
          "_GeoParquetOverlay.ts": {
            file: "assets/GeoParquetOverlay-HsoHMYXt.js",
          },
          "legacy.ts": { file: "assets/app.01234567.js" },
        }),
      },
    });
    const { createLocalServer } = await import("./server.js");
    const server = createLocalServer(store, config, jobs);
    const port = await listen(server);
    try {
      const base = `http://127.0.0.1:${port}`;
      const ranged = await fetch(`${base}/assets/app.01234567.js`, {
        headers: { range: "bytes=2-5" },
      });
      expect(ranged.status).toBe(206);
      expect(ranged.headers.get("content-range")).toBe("bytes 2-5/10");
      expect(ranged.headers.get("accept-ranges")).toBe("bytes");
      expect(ranged.headers.get("cache-control")).toBe(
        "public, max-age=31536000, immutable",
      );
      expect(await ranged.text()).toBe("2345");

      for (const path of [
        "/assets/index-cNtA-444.js",
        "/assets/GeoParquetOverlay-HsoHMYXt.js",
        "/assets/editor-style.css",
        "/assets/editor-logo.svg",
      ]) {
        const viteAsset = await fetch(`${base}${path}`);
        expect(viteAsset.headers.get("cache-control")).toBe(
          "public, max-age=31536000, immutable",
        );
      }
      const ordinaryHyphenated = await fetch(
        `${base}/assets/editor-settings.js`,
      );
      expect(ordinaryHyphenated.headers.get("cache-control")).toBe("no-cache");
      const undeclaredViteName = await fetch(
        `${base}/assets/index-ZZZZ9999.js`,
      );
      expect(undeclaredViteName.headers.get("cache-control")).toBe("no-cache");

      const full = await fetch(`${base}/assets/readme.txt`);
      const etag = full.headers.get("etag");
      expect(etag).toMatch(/^".+"$/);
      expect(full.headers.get("cache-control")).toBe("no-cache");
      const unchanged = await fetch(`${base}/assets/readme.txt`, {
        headers: { "if-none-match": etag! },
      });
      expect(unchanged.status).toBe(304);
      expect(await unchanged.text()).toBe("");

      const head = await fetch(`${base}/assets/readme.txt`, { method: "HEAD" });
      expect(head.status).toBe(200);
      expect(head.headers.get("content-length")).toBe("8");
      expect(await head.text()).toBe("");

      const index = await fetch(`${base}/`);
      expect(index.headers.get("cache-control")).toBe("no-store");

      const invalidRange = await fetch(`${base}/assets/readme.txt`, {
        headers: { range: "bytes=0-1,4-5" },
      });
      expect(invalidRange.status).toBe(416);
      expect(invalidRange.headers.get("content-range")).toBe("bytes */8");
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });

  it("uses no-cache when the Vite manifest is absent or malformed", async () => {
    for (const manifest of [undefined, "not json"]) {
      const { config, store, jobs } = await setup({
        editorFiles: {
          "index.html": "editor shell",
          "assets/index-cNtA-444.js": "hash-looking asset",
          ...(manifest === undefined
            ? {}
            : { ".vite/manifest.json": manifest }),
        },
      });
      const { createLocalServer } = await import("./server.js");
      const server = createLocalServer(store, config, jobs);
      const port = await listen(server);
      try {
        const response = await fetch(
          `http://127.0.0.1:${port}/assets/index-cNtA-444.js`,
        );
        expect(response.status).toBe(200);
        expect(response.headers.get("cache-control")).toBe("no-cache");
        await response.arrayBuffer();
      } finally {
        // Responses are fully consumed above; do not wait for Undici keep-alive
        // sockets between fixtures on newer Node versions.
        server.closeAllConnections();
        await new Promise<void>((resolve) => server.close(() => resolve()));
      }
    }
  });

  it("streams the validated opened file when its pathname is swapped", async () => {
    const { config, store, jobs, root, editorDirectory } = await setup({
      editorFiles: { "race.txt": "inside bytes" },
    });
    const outside = join(root, "outside.txt");
    // Match the service's canonical path (macOS aliases /var to /private/var).
    const target = await realpath(join(editorDirectory!, "race.txt"));
    await writeFile(outside, "outside bytes");
    const { createLocalServer } = await import("./server.js");
    const server = createLocalServer(store, config, jobs, {
      testOnlyAfterStaticOpen: async (openedPath) => {
        if (openedPath !== target) return;
        await rename(target, join(editorDirectory!, "opened.txt"));
        await symlink(outside, target);
      },
    });
    const port = await listen(server);
    try {
      const response = await fetch(`http://127.0.0.1:${port}/race.txt`);
      expect(await readFile(target, "utf8")).toBe("outside bytes");
      expect(response.status).toBe(200);
      expect(await response.text()).toBe("inside bytes");
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });

  it("rejects a pathname swapped before opened-file identity validation", async () => {
    const { config, store, jobs, root, editorDirectory } = await setup({
      editorFiles: { "race-before.txt": "inside bytes" },
    });
    const outside = join(root, "outside-before.txt");
    const target = await realpath(join(editorDirectory!, "race-before.txt"));
    await writeFile(outside, "outside bytes");
    const { createLocalServer } = await import("./server.js");
    const server = createLocalServer(store, config, jobs, {
      testOnlyBeforeStaticIdentityCheck: async (openedPath) => {
        if (openedPath !== target) return;
        await rename(target, join(editorDirectory!, "opened-before.txt"));
        await symlink(outside, target);
      },
    });
    const port = await listen(server);
    try {
      const response = await fetch(`http://127.0.0.1:${port}/race-before.txt`);
      expect(await readFile(target, "utf8")).toBe("outside bytes");
      expect(response.status).toBe(404);
      expect(await response.text()).toBe("Not found\n");
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });

  it.runIf(process.platform === "linux")(
    "closes the opened file when the client disconnects during identity validation",
    async () => {
      const { config, store, jobs, editorDirectory } = await setup({
        editorFiles: { "abort.txt": "inside bytes" },
      });
      const target = join(editorDirectory!, "abort.txt");
      let releaseIdentity!: () => void;
      const identityGate = new Promise<void>((resolve) => {
        releaseIdentity = resolve;
      });
      let opened!: () => void;
      const openedFile = new Promise<void>((resolve) => {
        opened = resolve;
      });
      const { createLocalServer } = await import("./server.js");
      const server = createLocalServer(store, config, jobs, {
        testOnlyBeforeStaticIdentityCheck: async (openedPath) => {
          if (openedPath !== target) return;
          opened();
          await identityGate;
        },
      });
      const port = await listen(server);
      const request = httpRequest({
        host: "127.0.0.1",
        port,
        path: "/abort.txt",
      });
      request.on("error", () => undefined);
      request.end();
      try {
        await openedFile;
        const descriptor = await descriptorFor(target);
        expect(descriptor).not.toBeNull();
        const expectedTarget = await realpath(target);
        request.destroy();
        await waitUntil(
          async () =>
            (await readlink(descriptor!).catch(() => null)) !== expectedTarget,
        );
        releaseIdentity();
      } finally {
        request.destroy();
        releaseIdentity();
        await new Promise<void>((resolve) => server.close(() => resolve()));
      }
    },
  );

  it("applies capability authorization before routing without disclosing the token", async () => {
    const token = "desktop-secret-that-must-not-leak";
    const { config, store, jobs } = await setup({
      capabilityToken: token,
      editorFiles: { "index.html": "protected editor" },
    });
    const { createLocalServer } = await import("./server.js");
    const server = createLocalServer(store, config, jobs);
    const port = await listen(server);
    try {
      for (const headers of [
        undefined,
        { authorization: "Bearer wrong" },
      ] satisfies Array<HeadersInit | undefined>) {
        const response = await fetch(`http://127.0.0.1:${port}/health`, {
          headers,
        });
        expect(response.status).toBe(401);
        expect(response.headers.get("authorization")).toBeNull();
        expect(await response.text()).toBe('{"error":"Unauthorized"}\n');
      }
      const accepted = await fetch(`http://127.0.0.1:${port}/`, {
        headers: { authorization: `Bearer ${token}` },
      });
      expect(accepted.status).toBe(200);
      expect(await accepted.text()).toBe("protected editor");

      const untrustedMutation = await fetch(
        `http://127.0.0.1:${port}/api/projects`,
        {
          method: "POST",
          headers: {
            authorization: `Bearer ${token}`,
            origin: "https://attacker.example",
          },
          body: "{}",
        },
      );
      expect(untrustedMutation.status).toBe(403);
      expect(await untrustedMutation.text()).toBe(
        '{"error":"Untrusted request origin"}\n',
      );
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });

  it("refuses server construction if the test seam disables origin enforcement in capability mode", async () => {
    const { config, store, jobs } = await setup({
      capabilityToken: "desktop-secret-token-at-least-32-chars",
    });
    const { createLocalServer } = await import("./server.js");
    expect(() =>
      (
        createLocalServer as unknown as (
          ...args: [typeof store, typeof config, typeof jobs, object]
        ) => Server
      )(store, config, jobs, { testOnlyDisableTrustedMutationOrigin: true }),
    ).toThrow(/trusted.*origin/i);
  });
});

it("guards enhancement requests and rejects stale source versions through the HTTP route", async () => {
  const token = "enhancement-test-capability-secret";
  const { config, store, jobs } = await setup({ capabilityToken: token });
  const { GenerationJobs } = await import("./generation/jobs.js");
  const { createLocalServer } = await import("./server.js");
  let planned = false;
  const generation = new GenerationJobs(store, {
    configured: true,
    plan: async () => {
      planned = true;
      throw new Error("Unexpected generation");
    },
  });
  const source = await store.create({ title: "Existing story" });
  const server = createLocalServer(store, config, { ...jobs, generation });
  const port = await listen(server);
  const url = `http://127.0.0.1:${port}/api/generation/enhance`;
  try {
    for (const authorization of [undefined, "Bearer wrong"]) {
      const response = await fetch(url, {
        method: "POST",
        headers: authorization ? { authorization } : {},
        body: "{}",
      });
      expect(response.status).toBe(401);
    }
    const unauthorizedOrigin = await fetch(url, {
      method: "POST",
      headers: {
        authorization: `Bearer ${token}`,
        origin: "https://attacker.example",
      },
      body: "{}",
    });
    expect(unauthorizedOrigin.status).toBe(403);
    const stale = await fetch(url, {
      method: "POST",
      headers: {
        authorization: `Bearer ${token}`,
        origin: "http://localhost:5173",
        "content-type": "application/json",
      },
      body: JSON.stringify({
        projectId: source.id,
        sourceUpdated: "2000-01-01T00:00:00.000Z",
        brief: {
          title: "Enhance",
          audience: "Public",
          takeaway: "",
          narrative: "",
          visualDirection: "River",
          references: [],
          requestedOutputs: ["illustration"],
        },
      }),
    });
    expect(stale.status).toBe(400);
    expect((await stale.json()).error).toBe(
      "This story changed after the enhancement form opened. Reload the page to use its latest content.",
    );
    expect(planned).toBe(false);
    expect(generation.activity()).toBe(0);
    expect(await store.read(source.id)).toEqual(source);
  } finally {
    generation.close();
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});

it("adds shared data without a story, attaches without a client save, and serves byte ranges", async () => {
  const { config, store, jobs } = await setup();
  const { createLocalServer } = await import("./server.js");
  const server = createLocalServer(store, config, jobs);
  const port = await listen(server);
  const origin = `http://127.0.0.1:${port}`;
  try {
    const response = await fetch(
      `${origin}/api/data-library?filename=places.geojson`,
      {
        method: "POST",
        headers: { origin },
        body: '{"type":"FeatureCollection","features":[]}',
      },
    );
    expect(response.status).toBe(201);
    const source = (await response.json()) as { id: string; path: string };
    expect(await (await fetch(`${origin}/api/data-library`)).json()).toEqual({
      sources: [source],
      imports: [],
      invalidEntries: [],
    });
    const story = await store.create({ title: "Shared map" });
    const attach = await fetch(
      `${origin}/api/data-library/${source.id}/stories/${story.id}`,
      { method: "POST", headers: { origin } },
    );
    expect(attach.status).toBe(200);
    const asset = await fetch(
      `${origin}/api/projects/${story.id}/assets/${source.path}`,
      { headers: { range: "bytes=0-6" } },
    );
    expect(asset.status).toBe(206);
    expect(await asset.text()).toBe('{"type"');
    const direct = await fetch(
      `${origin}/api/data-library/${source.id}/content`,
    );
    expect(direct.status).toBe(200);
    expect(await direct.json()).toMatchObject({ type: "FeatureCollection" });
    const edited = await fetch(`${origin}/api/data-library/${source.id}`, {
      method: "PUT",
      headers: { origin, "content-type": "application/json" },
      body: JSON.stringify({ ...source, label: "Renamed dataset" }),
    });
    expect(edited.status).toBe(200);
    expect(await edited.json()).toMatchObject({ label: "Renamed dataset" });
    expect(
      await (await fetch(`${origin}/api/data-library`)).json(),
    ).toMatchObject({ sources: [{ label: "Renamed dataset" }] });
    const again = await fetch(
      `${origin}/api/data-library/${source.id}/stories/${story.id}`,
      { method: "POST", headers: { origin } },
    );
    expect(again.status).toBe(200);
    expect((await store.read(story.id)).sources).toHaveLength(1);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});

it("refuses invalid library attachment targets and cross-origin writes without changing the story", async () => {
  const { config, store, jobs } = await setup();
  const { createLocalServer } = await import("./server.js");
  const server = createLocalServer(store, config, jobs);
  const origin = `http://127.0.0.1:${await listen(server)}`;
  try {
    const story = await store.create({ title: "Untouched" });
    const upload = await fetch(
      `${origin}/api/data-library?filename=test.json`,
      { method: "POST", headers: { origin }, body: "{}" },
    );
    const source = (await upload.json()) as { id: string };
    for (const [dataset, target] of [
      ["invalid", story.id],
      ["12345678-1234-1234-1234-123456789012", story.id],
      [source.id, "missing-story"],
      [source.id, "%2E%2E%2Foutside"],
    ]) {
      const result = await fetch(
        `${origin}/api/data-library/${dataset}/stories/${target}`,
        { method: "POST", headers: { origin } },
      );
      expect([400, 404]).toContain(result.status);
      expect(await store.read(story.id)).toEqual(story);
    }
    const rejected = await fetch(
      `${origin}/api/data-library?filename=blocked.json`,
      {
        method: "POST",
        headers: { origin: "https://attacker.example" },
        body: "{}",
      },
    );
    expect(rejected.status).toBe(403);
    const entries = await (await fetch(`${origin}/api/data-library`)).json();
    expect(entries.sources).toHaveLength(1);
    const base = {
      id: "test",
      label: "Remote",
      kind: "cog",
      locator: "https://example.com/data.tif",
      delivery: "connected",
    };
    for (const changes of [
      { locator: "https://user:password@example.com/data.tif" },
      { locator: "ftp://example.com/data.tif" },
      { delivery: "included" },
      { kind: "local-geojson", path: "assets/data.geojson" },
    ]) {
      const result = await fetch(`${origin}/api/data-library`, {
        method: "POST",
        headers: { origin, "content-type": "application/json" },
        body: JSON.stringify({ ...base, ...changes }),
      });
      expect(result.status).toBe(400);
      expect((await result.json()).error).toContain("Use a public HTTP(S)");
    }
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});

it.each(["entry", "file"])(
  "refuses a shared %s symlink escaping the workspace through both content routes",
  async (kind) => {
    const { config, store, jobs } = await setup();
    const { createLocalServer } = await import("./server.js");
    const server = createLocalServer(store, config, jobs);
    const origin = `http://127.0.0.1:${await listen(server)}`;
    try {
      const story = await store.create({ title: "Contained" });
      const upload = await fetch(
        `${origin}/api/data-library?filename=test.json`,
        { method: "POST", headers: { origin }, body: "{}" },
      );
      const source = (await upload.json()) as { id: string; path: string };
      const entry = join(store.root, ".data-library", source.id);
      const outside = await mkdtemp(join(tmpdir(), "library-outside-"));
      temporaryDirectories.push(outside);
      const secret = join(outside, "data.json");
      await writeFile(secret, "private-outside-content");
      if (kind === "entry") {
        await writeFile(
          join(outside, "source.json"),
          await readFile(join(entry, "source.json")),
        );
        await rm(entry, { recursive: true });
        await symlink(outside, entry);
      } else {
        await rm(join(entry, "data.json"));
        await symlink(secret, join(entry, "data.json"));
      }
      for (const path of [
        `/api/data-library/${source.id}/content`,
        `/api/projects/${story.id}/assets/${source.path}`,
      ]) {
        const result = await fetch(origin + path);
        expect(result.status).toBe(400);
        expect(await result.text()).not.toContain("private-outside-content");
      }
      const attach = await fetch(
        `${origin}/api/data-library/${source.id}/stories/${story.id}`,
        { method: "POST", headers: { origin } },
      );
      expect(attach.status).toBe(400);
      expect(await store.read(story.id)).toEqual(story);
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  },
);
it("exposes artwork recovery summaries and validates preview requests without saving", async () => {
  const { store, config, jobs } = await setup();
  const source = await store.create({ title: "Recovery routes" });
  const { createLocalServer } = await import("./server.js");
  const server = createLocalServer(store, config, jobs);
  const port = await listen(server),
    origin = `http://127.0.0.1:${port}`;
  try {
    expect(
      await fetch(`${origin}/api/projects/${source.id}/artwork-revisions`).then(
        (r) => r.json(),
      ),
    ).toEqual([]);
    const response = await fetch(
      `${origin}/api/projects/${source.id}/artwork-revisions/${"a".repeat(32)}/restore-preview`,
      {
        method: "POST",
        headers: { origin, "content-type": "application/json" },
        body: JSON.stringify({
          expectedUpdated: source.metadata.updated,
          target: { kind: "chapter", id: "opening" },
          path: "/etc/passwd",
        }),
      },
    );
    expect(response.status).toBe(400);
    expect(await store.read(source.id)).toEqual(source);
  } finally {
    server.closeAllConnections();
    await new Promise<void>((r) => server.close(() => r()));
  }
});

it.each(["tif", "zip"])(
  "automatically starts %s preparation, blocks raw preview/attachment, and downloads the exact original",
  async (extension) => {
    const { config, store, jobs } = await setup();
    const { createLocalServer } = await import("./server.js");
    const server = createLocalServer(store, config, jobs);
    const port = await listen(server);
    const origin = `http://127.0.0.1:${port}`;
    try {
      const response = await fetch(
        `${origin}/api/data-library?filename=survey.${extension}`,
        { method: "POST", headers: { origin }, body: "original pixels" },
      );
      const source = (await response.json()) as { id: string };
      await jobs.conversion.whenIdle();
      // This fixture's worker returns no output: the dataset remains recoverable, not map-ready.
      const listed = await (await fetch(`${origin}/api/data-library`)).json();
      expect(listed.pendingPreparationIds).toEqual([source.id]);
      expect(listed.pendingRasterIds).toEqual(
        extension === "tif" ? [source.id] : [],
      );
      expect(jobs.conversion.workspaceJob(source.id)?.status).toBe("failed");
      const raw = await fetch(
        `${origin}/api/data-library/${source.id}/content`,
      );
      expect(raw.status).toBe(409);
      const story = await store.create({ title: "No raw raster" });
      expect(
        (
          await fetch(
            `${origin}/api/data-library/${source.id}/stories/${story.id}`,
            { method: "POST", headers: { origin } },
          )
        ).status,
      ).toBe(409);
      const download = await fetch(
        `${origin}/api/data-library/${source.id}/original`,
      );
      expect(download.status).toBe(200);
      expect(download.headers.get("content-disposition")).toContain(
        "attachment;",
      );
      expect(download.headers.get("content-disposition")).toContain(
        `survey.${extension}`,
      );
      expect(await download.text()).toBe("original pixels");
      const activeJob = jobs.conversion.workspaceJob(source.id)!;
      const jobLookup = vi
        .spyOn(jobs.conversion, "workspaceJob")
        .mockReturnValueOnce({ ...activeJob, status: "running" });
      expect(
        (
          await fetch(`${origin}/api/data-library/${source.id}/use-original`, {
            method: "POST",
            headers: { origin },
          })
        ).status,
      ).toBe(409);
      jobLookup.mockRestore();
      if (extension === "zip") {
        expect(
          (
            await fetch(
              `${origin}/api/data-library/${source.id}/use-original`,
              { method: "POST", headers: { origin } },
            )
          ).status,
        ).toBe(400);
        expect(
          (await fetch(`${origin}/api/data-library/${source.id}/content`))
            .status,
        ).toBe(409);
        return;
      }
      expect(
        (
          await fetch(`${origin}/api/data-library/${source.id}/use-original`, {
            method: "POST",
            headers: { origin },
          })
        ).status,
      ).toBe(200);
      expect(
        await (
          await fetch(`${origin}/api/data-library/${source.id}/content`)
        ).text(),
      ).toBe("original pixels");
      expect(
        (
          await fetch(
            `${origin}/api/data-library/${source.id}/stories/${story.id}`,
            { method: "POST", headers: { origin } },
          )
        ).status,
      ).toBe(200);
      expect(
        (await (await fetch(`${origin}/api/data-library`)).json())
          .pendingRasterIds,
      ).toBeUndefined();
      expect(
        (
          await fetch(`${origin}/api/data-library/${source.id}/original`)
        ).headers.get("content-disposition"),
      ).toContain("attachment;");
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  },
);

it("deletes unused workspace data but reports the stories that still reference it", async () => {
  const { config, store, jobs } = await setup();
  const { createLocalServer } = await import("./server.js");
  const server = createLocalServer(store, config, jobs);
  const port = await listen(server);
  const origin = `http://127.0.0.1:${port}`;
  try {
    const source = (await (
      await fetch(`${origin}/api/data-library?filename=places.json`, {
        method: "POST",
        headers: { origin },
        body: "{}",
      })
    ).json()) as { id: string };
    const story = await store.create({ title: "My story" });
    await fetch(`${origin}/api/data-library/${source.id}/stories/${story.id}`, {
      method: "POST",
      headers: { origin },
    });
    const blocked = await fetch(`${origin}/api/data-library/${source.id}`, {
      method: "DELETE",
      headers: { origin },
    });
    expect(blocked.ok).toBe(false);
    expect(await blocked.text()).toContain("My story");
    const current = await store.read(story.id);
    await store.save(story.id, { ...current, sources: [] });
    expect(
      (
        await fetch(`${origin}/api/data-library/${source.id}`, {
          method: "DELETE",
          headers: { origin },
        })
      ).ok,
    ).toBe(true);
    expect(
      (await (await fetch(`${origin}/api/data-library`)).json()).sources,
    ).toEqual([]);
    expect(
      (await fetch(`${origin}/api/data-library/${source.id}/original`)).ok,
    ).toBe(false);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});

it("serves and attaches imports without library scans while preserving deletion guards", async () => {
  const { config, store, jobs } = await setup();
  const { WorkspaceImports } = await import("@earth-stories/project-store");
  const imports = new WorkspaceImports(store.root);
  const item = await imports.importFile(
    "points.csv",
    (async function* () {
      yield Buffer.from("x,y\n1,2\n");
    })(),
    1024,
  );
  const story = await store.create({ title: "Import checks" });
  const { createLocalServer } = await import("./server.js");
  const server = createLocalServer(store, config, jobs);
  const origin = `http://127.0.0.1:${await listen(server)}`;
  // Tile requests and attachment must never depend on a library-wide scan.
  const scan = vi
    .spyOn(WorkspaceImports.prototype, "list")
    .mockRejectedValue(new Error("Unexpected library scan"));
  const base = `${origin}/api/data-library/${item.id}`;
  try {
    expect((await fetch(`${base}/content`)).status).toBe(409);
    expect(
      (
        await fetch(`${base}/stories/${story.id}`, {
          method: "POST",
          headers: { origin },
        })
      ).status,
    ).toBe(409);
    await imports.prepare(
      item.id,
      "pmtiles",
      async (_input, output) => {
        await writeFile(output, "PMTiles fixture");
        return "Test conversion";
      },
      new AbortController().signal,
    );
    const range = await fetch(`${base}/content`, {
      headers: { range: "bytes=0-6" },
    });
    expect(range.status).toBe(206);
    expect(await range.text()).toBe("PMTiles");
    expect(
      (
        await fetch(`${base}/stories/${story.id}`, {
          method: "POST",
          headers: { origin },
        })
      ).status,
    ).toBe(200);
    // Deletion intentionally scans references to protect related datasets.
    scan.mockRestore();
    // Prepared imports still retain import.json; deletion must use source guards.
    const blocked = await fetch(base, {
      method: "DELETE",
      headers: { origin },
    });
    expect(await blocked.json()).toMatchObject({
      error: expect.stringContaining("Import checks"),
    });
    expect(blocked.status).toBe(400);
    expect((await store.read(story.id)).sources).toHaveLength(1);
    const pending = await imports.importFile(
      "other.csv",
      (async function* () {
        yield Buffer.from("x,y\n");
      })(),
      1024,
    );
    const removed = await fetch(`${origin}/api/data-library/${pending.id}`, {
      method: "DELETE",
      headers: { origin },
    });
    expect(await removed.json()).toEqual({ deleted: pending.id });
    expect(removed.status).toBe(200);
    expect(await imports.exists(pending.id)).toBe(false);
  } finally {
    scan.mockRestore();
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});

it("cancels a whole upload batch including ready and partially copied files, preserving existing data", async () => {
  const { config, store, jobs } = await setup();
  const { createLocalServer } = await import("./server.js");
  const server = createLocalServer(store, config, jobs);
  const origin = `http://127.0.0.1:${await listen(server)}`;
  const post = (path: string, body?: string) =>
    fetch(origin + path, { method: "POST", headers: { origin }, body });
  try {
    const existing = await (
      await post("/api/data-library?filename=existing.geojson", "{}")
    ).json();
    const { id } = await (await post("/api/data-upload-batches")).json();
    const ready = await (
      await post(`/api/data-library?filename=ready.geojson&batchId=${id}`, "{}")
    ).json();
    const pending = httpRequest(
      `${origin}/api/data-library?filename=partial.tif&batchId=${id}`,
      { method: "POST", headers: { origin, "content-length": "1000000" } },
    );
    pending.on("error", () => {});
    pending.write(Buffer.alloc(256));
    await waitUntil(
      async () =>
        (await readdir(join(store.root, ".data-library"))).some((name) =>
          name.startsWith(".pending-"),
        ),
      2000,
    );
    const cancelled = await post(`/api/data-upload-batches/${id}/cancel`);
    expect(cancelled.status).toBe(200);
    expect(await cancelled.json()).toEqual({ removed: [ready.id] });
    pending.destroy();
    expect(
      (await (await fetch(origin + "/api/data-library")).json()).sources.map(
        (source: any) => source.id,
      ),
    ).toEqual([existing.id]);
    expect(
      (await readdir(join(store.root, ".data-library"))).filter((name) =>
        name.startsWith(".pending-"),
      ),
    ).toEqual([]);
    expect(
      (
        await post(
          `/api/data-library?filename=late.geojson&batchId=${id}`,
          "{}",
        )
      ).ok,
    ).toBe(false);
    expect((await post(`/api/data-upload-batches/${id}/cancel`)).ok).toBe(true);
    expect(
      (await fetch(`${origin}/api/data-library/${existing.id}/original`)).ok,
    ).toBe(true);
  } finally {
    server.closeAllConnections();
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});

it("opens the editable Great Salt Lake example and copies each bundled evidence asset", async () => {
  const { config, store, jobs } = await setup();
  const { createLocalServer } = await import("./server.js");
  const server = createLocalServer(store, config, jobs);
  const origin = `http://127.0.0.1:${await listen(server)}`;
  try {
    const created = await fetch(
      `${origin}/api/examples/stories/great-salt-lake`,
      {
        method: "POST",
        headers: { origin },
      },
    );
    expect(created.status).toBe(201);
    const project = await store.read("example-great-salt-lake");
    expect(project.sources.map(({ id }) => id)).toEqual(
      expect.arrayContaining(["nlcd-1986", "nlcd-2022", "nlcd-2025"]),
    );
    for (const source of project.sources) {
      const assetPath =
        "path" in source
          ? source.path
          : "locator" in source
            ? source.locator
            : undefined;
      if (!assetPath) throw new Error("Expected bundled asset");
      const copied = await readFile(store.assetPath(project.id, assetPath));
      const bundled = await readFile(
        new URL(
          `./example-assets/${project.id}/${assetPath.split("/").at(-1)}`,
          import.meta.url,
        ),
      );
      expect(copied.equals(bundled)).toBe(true);
      expect(copied.length).toBeGreaterThan(0);
    }
    const maps = project.chapters
      .filter((chapter) => chapter.type === "map")
      .filter((chapter) =>
        ["playback", "extremes", "recent"].includes(chapter.id),
      );
    expect(
      maps.map((chapter) => chapter.rasterTimeline?.initialFrameId),
    ).toEqual(["year-1986", "year-1986", "year-2022"]);
    expect(maps[1]?.rasterTimeline?.comparison).toMatchObject({
      leftFrameId: "year-1986",
      rightFrameId: "year-2022",
    });
    expect(maps[2]?.rasterTimeline?.comparison).toMatchObject({
      leftFrameId: "year-2022",
      rightFrameId: "year-2025",
    });
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});
