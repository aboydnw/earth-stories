/** Connected reader smoke proof using disposable copies of the seven ported examples. */
import { spawn } from "node:child_process";
import { mkdtemp, mkdir, readFile, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { createServer } from "node:http";
import { setTimeout as delay } from "node:timers/promises";
import assert from "node:assert/strict";
import { buildPublication } from "../packages/publisher/src/build.js";
import { serveEditorFile } from "../apps/local-service/src/static.js";
import { ProjectStore } from "../packages/project-store/src/store.js";
import { portedExampleStories } from "../apps/local-service/src/portedExamples.js";
import { loadExampleAssetFiles } from "../apps/local-service/src/exampleAssets.js";
class CdpClient {
  #nextId = 0;
  #pending = new Map<
    number,
    { resolve: (value: any) => void; reject: (cause: Error) => void }
  >();
  readonly events: Array<(message: any) => void> = [];

  constructor(readonly socket: WebSocket) {
    socket.addEventListener("message", (event) => {
      const message = JSON.parse(String(event.data));
      if (typeof message.id === "number") {
        const pending = this.#pending.get(message.id);
        if (!pending) return;
        this.#pending.delete(message.id);
        if (message.error) pending.reject(new Error(message.error.message));
        else pending.resolve(message.result);
        return;
      }
      for (const listener of this.events) listener(message);
    });
    const rejectPending = () => {
      const error = new Error("CDP socket closed before receiving a response");
      for (const pending of this.#pending.values()) pending.reject(error);
      this.#pending.clear();
    };
    socket.addEventListener("close", rejectPending, { once: true });
    socket.addEventListener("error", rejectPending, { once: true });
  }

  send(method: string, params: Record<string, unknown> = {}) {
    const id = ++this.#nextId;
    return new Promise<any>((resolve, reject) => {
      const timeout = setTimeout(() => {
        this.#pending.delete(id);
        reject(new Error(`CDP request timed out: ${method}`));
      }, 10_000);
      this.#pending.set(id, {
        resolve: (value) => {
          clearTimeout(timeout);
          resolve(value);
        },
        reject: (cause) => {
          clearTimeout(timeout);
          reject(cause);
        },
      });
      this.socket.send(JSON.stringify({ id, method, params }));
    });
  }
}

async function openCdp(url: string) {
  const socket = new WebSocket(url);
  await new Promise<void>((resolve, reject) => {
    socket.addEventListener("open", () => resolve(), { once: true });
    socket.addEventListener(
      "error",
      () => reject(new Error("CDP socket failed")),
      {
        once: true,
      },
    );
  });
  return new CdpClient(socket);
}

const root = await mkdtemp(join(tmpdir(), "earth-example-ports-"));
const evidence = resolve(
  process.env.PORT_PROOF_OUTPUT ?? "docs/review/example-story-ports",
);
await mkdir(evidence, { recursive: true });
const store = new ProjectStore(join(root, "projects"));
const stories = portedExampleStories.filter(
  (s) => !process.env.PORT_PROOF_STORY || s.id === process.env.PORT_PROOF_STORY,
);
const names = stories.map((s) => s.id);
const server = createServer(async (req, res) => {
  const parts = new URL(req.url!, "http://localhost").pathname
    .split("/")
    .filter(Boolean);
  const name = parts.shift();
  if (!name || !names.includes(name)) {
    res.writeHead(404);
    res.end();
    return;
  }
  const result = await serveEditorFile(
    req,
    res,
    join(root, "publications", name),
    "/" + (parts.join("/") || "index.html"),
  );
  if (result !== "served") {
    res.writeHead(404);
    res.end();
  }
});
await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
const address = server.address();
assert(address && typeof address === "object");
const origin = `http://127.0.0.1:${address.port}`;
let chrome: ReturnType<typeof spawn> | undefined;
let cdp: CdpClient | undefined;
const results: unknown[] = [];
try {
  for (const story of stories) {
    await store.createFromTemplate(
      story,
      await loadExampleAssetFiles(story.id),
    );
    await buildPublication({
      projectDirectory: join(root, "projects", story.id),
      outputDirectory: join(root, "publications", story.id),
      viewerDirectory: resolve("dist/viewer"),
    });
    console.log(`Built ${story.id}`);
  }
  const profile = join(root, "chrome");
  await mkdir(profile);
  chrome = spawn(
    "/usr/bin/xvfb-run",
    [
      "-a",
      process.env.CHROME_PATH ?? "/usr/bin/google-chrome",
      "--no-sandbox",
      "--disable-dev-shm-usage",
      "--enable-unsafe-swiftshader",
      "--ignore-gpu-blocklist",
      "--use-angle=swiftshader",
      "--remote-debugging-port=0",
      `--user-data-dir=${profile}`,
      "about:blank",
    ],
    { stdio: "ignore", detached: true },
  );
  let port = "";
  for (let i = 0; i < 100; i++) {
    try {
      port = (
        await readFile(join(profile, "DevToolsActivePort"), "utf8")
      ).split("\n")[0]!;
      break;
    } catch {
      await delay(100);
    }
  }
  assert(port, "Browser did not start");
  const target = (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, {
    method: "PUT",
  }).then((r) => r.json())) as { webSocketDebuggerUrl: string };
  cdp = await openCdp(target.webSocketDebuggerUrl);
  await cdp.send("Page.enable");
  await cdp.send("Runtime.enable");
  let exceptions: string[] = [];
  cdp.events.push((m) => {
    if (m.method === "Runtime.exceptionThrown")
      exceptions.push(
        m.params.exceptionDetails.exception?.description ??
          JSON.stringify(m.params.exceptionDetails),
      );
  });
  const evaluate = async (expression: string) => {
    const r = await cdp!.send("Runtime.evaluate", {
      expression,
      awaitPromise: true,
      returnByValue: true,
    });
    if (r.exceptionDetails) throw new Error(JSON.stringify(r.exceptionDetails));
    return r.result.value;
  };
  for (const story of stories) {
    for (const width of process.env.PORT_PROOF_WIDTH
      ? [Number(process.env.PORT_PROOF_WIDTH)]
      : [1440, 390]) {
      exceptions = [];
      await cdp.send("Emulation.setDeviceMetricsOverride", {
        width,
        height: 900,
        deviceScaleFactor: 1,
        mobile: false,
      });
      await cdp.send("Page.navigate", { url: "about:blank" });
      for (let i = 0; i < 100; i++) {
        if (
          await evaluate(
            'location.href === "about:blank" && !document.querySelector("h1")',
          )
        )
          break;
        await delay(50);
      }
      await cdp.send("Page.navigate", { url: `${origin}/${story.id}/` });
      let loaded = false;
      for (let i = 0; i < 150; i++) {
        loaded = await evaluate(
          `document.readyState === "complete" && document.querySelector('h1')?.textContent === ${JSON.stringify(story.metadata.title)}`,
        );
        if (loaded) break;
        await delay(100);
      }
      assert(loaded, `Reader failed: ${story.id}`);
      const first = story.chapters.find(
        (c) =>
          (c.type === "scrolly" || c.type === "map") &&
          c.sourceId !== "context",
      )!;
      let mounted = false;
      for (let i = 0; i < 150; i++) {
        mounted = await evaluate(
          `!!document.getElementById(${JSON.stringify(first.id)})`,
        );
        if (mounted) break;
        await evaluate("window.scrollBy(0, 150)");
        await delay(100);
      }
      assert(mounted, `Chapter did not mount: ${first.id}`);
      await evaluate(
        `document.getElementById(${JSON.stringify(first.id)})?.scrollIntoView({block:"center"})`,
      );
      let ready = false;
      for (let i = 0; i < 150; i++) {
        ready = await evaluate(
          `document.querySelector(${JSON.stringify(`[aria-label="Map for ${first.title}"]`)})?.dataset.mapReady === "true"`,
        );
        if (ready) break;
        await delay(200);
      }
      // Map readiness includes metadata; allow connected imagery tiles to paint.
      await delay(5000);
      const overflow = await evaluate(
        "document.documentElement.scrollWidth > innerWidth + 1",
      );
      const errors = await evaluate(
        "Array.from(document.querySelectorAll('[role=alert], .story-map__error')).map(e => e.textContent)",
      );
      const result = {
        id: story.id,
        width,
        ready,
        overflow,
        errors,
        exceptions: [...exceptions],
      };
      results.push(result);
      console.log(JSON.stringify(result));
      const capture = await cdp.send("Page.captureScreenshot", {
        format: "png",
      });
      await writeFile(
        join(evidence, `${story.id}-${width}.png`),
        Buffer.from(capture.data, "base64"),
      );
    }
  }
  await writeFile(
    join(
      evidence,
      `${process.env.PORT_PROOF_STORY ?? "all"}-${process.env.PORT_PROOF_WIDTH ?? "both"}-results.json`,
    ),
    JSON.stringify(results, null, 2) + "\n",
  );
  assert(
    results.every(
      (r: any) =>
        r.ready && !r.overflow && !r.errors.length && !r.exceptions.length,
    ),
    "Reader proof has failures; inspect the per-story results JSON",
  );
} finally {
  cdp?.socket.close();
  if (chrome?.pid) process.kill(-chrome.pid, "SIGTERM");
  await new Promise<void>((resolve) => server.close(() => resolve()));
  await rm(root, {
    recursive: true,
    force: true,
    maxRetries: 3,
    retryDelay: 200,
  });
}
