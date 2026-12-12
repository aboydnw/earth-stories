import { spawn } from "node:child_process";
import { mkdtemp, mkdir, readFile, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import assert from "node:assert/strict";
import { createServer as createViteServer } from "vite";
import { startLocalService } from "../apps/local-service/src/runtime.js";
import { ProjectStore } from "../packages/project-store/src/store.js";
import { findExampleStory } from "../apps/local-service/src/examples.js";
import { loadExampleAssetFiles } from "../apps/local-service/src/exampleAssets.js";
import { serveEditorFile } from "../apps/local-service/src/static.js";
import { buildPublication } from "../packages/publisher/src/build.js";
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
      }, 45_000);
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

const root = await mkdtemp(join(tmpdir(), "earth-feedback-proof-"));
const authoring = process.env.FEEDBACK_PROOF_MODE === "authoring";
const published = process.env.FEEDBACK_PROOF_MODE === "publication";
const width = Number(process.env.FEEDBACK_PROOF_WIDTH ?? 1440);
const evidence = resolve(
  process.env.FEEDBACK_PROOF_OUTPUT ?? "docs/review/temporal-feedback",
);
await mkdir(evidence, { recursive: true });
const store = new ProjectStore(join(root, "projects"));
const story = authoring
  ? await store.create({ title: "Feedback authoring proof" })
  : findExampleStory("temporal-fields")!;
if (!authoring)
  await store.createFromTemplate(story, await loadExampleAssetFiles(story.id));
const credentials = {
  read: async () => null,
  write: async () => {},
  clear: async () => {},
};
const service = await startLocalService({
  host: "127.0.0.1",
  port: 0,
  projectsDirectory: join(root, "projects"),
  viewerDirectory: resolve("dist/viewer"),
  editorDirectory: resolve("dist/editor"),
  conversion: {
    pixiExecutable: join(root, "pixi"),
    manifestDirectory: root,
    workerDirectory: root,
    pixiHome: null,
  },
  credentials,
  chatgptCredentials: credentials,
  chatgptLockPath: join(root, "chatgpt.lock"),
  capabilityToken: null,
});
process.env.EARTH_STORIES_PORT = new URL(service.origin).port;
if (!authoring)
  await buildPublication({
    projectDirectory: join(root, "projects", story.id),
    outputDirectory: join(root, "publication"),
    viewerDirectory: resolve("dist/viewer"),
  });
const vite = await createViteServer({
  root: resolve("apps/editor"),
  configFile: resolve("apps/editor/vite.config.ts"),
  server: { port: 0, host: "127.0.0.1" },
  plugins: [
    {
      name: "feedback-publication",
      configureServer(server) {
        server.middlewares.use("/publication", async (req, res, next) => {
          const result = await serveEditorFile(
            req,
            res,
            join(root, "publication"),
            req.url === "/" ? "/index.html" : req.url || "/index.html",
          );
          if (result !== "served") next();
        });
      },
    },
  ],
});
await vite.listen();
const origin = vite.resolvedUrls!.local[0]!.replace(/\/$/, "");
let chrome: ReturnType<typeof spawn> | undefined;
let cdp: CdpClient | undefined;
try {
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
  await cdp.send("Page.bringToFront");
  await cdp.send("Emulation.setFocusEmulationEnabled", { enabled: true });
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

  const until = async (expression: string, limit = 300) => {
    for (let i = 0; i < limit; i++) {
      if (await evaluate(expression)) return;
      await delay(100);
    }
    throw new Error(`Timed out: ${expression}`);
  };
  const shot = async (name: string) => {
    await delay(450);
    const r = await cdp!.send("Page.captureScreenshot", { format: "png" });
    await writeFile(
      join(
        evidence,
        `${authoring ? "authoring" : published ? "published" : "preview"}-${width}-${name}.png`,
      ),
      Buffer.from(r.data, "base64"),
    );
  };
  const go = async (url: string) => {
    await cdp!.send("Page.navigate", { url });
    await until('document.readyState === "complete"');
  };
  await cdp!.send("Emulation.setDeviceMetricsOverride", {
    width,
    height: 1000,
    deviceScaleFactor: 1,
    mobile: false,
  });
  if (authoring) {
    await go(`${origin}/stories/${story.id}`);
    const click = async (text: string, exact = true) => {
      const expression = `Array.from(document.querySelectorAll('button')).find(b => ${exact ? "b.textContent.trim() ===" : "b.textContent.trim().includes("} ${JSON.stringify(text)}${exact ? "" : ")"})`;
      await until(`!!(${expression})`);
      await evaluate(`(${expression}).focus(); (${expression}).click()`);
      await delay(150);
    };
    const save = async () => {
      await click("Save");
      await until(
        "Array.from(document.querySelectorAll('button')).some(b=>b.textContent.trim()==='Save' && b.disabled)",
      );
      return store.read(story.id);
    };
    const upload = async (name: string, coordinates: number[]) => {
      const path = join(root, name);
      await writeFile(
        path,
        JSON.stringify({
          type: "FeatureCollection",
          features: [
            {
              type: "Feature",
              properties: { name },
              geometry: { type: "Point", coordinates },
            },
          ],
        }),
      );
      const { root: doc } = await cdp!.send("DOM.getDocument");
      const { nodeId } = await cdp!.send("DOM.querySelector", {
        nodeId: doc.nodeId,
        selector: ".file-import input[type=file]",
      });
      await cdp!.send("DOM.setFileInputFiles", { nodeId, files: [path] });
      await until(
        '!document.querySelector("[role=dialog]") && !!document.querySelector(".chapter-inspector")',
      );
    };
    await click("Add chapter");
    await click("Map", false);
    await until(
      'document.querySelector(".chapter-canvas__state")?.textContent.includes("Add a layer")',
    );
    assert.equal(
      await evaluate('!!document.querySelector(".editor-blocking-guidance")'),
      false,
    );
    assert.equal(
      await evaluate(
        'document.querySelector(".chapter-item.is-active .chapter-link strong")?.textContent',
      ),
      "Map",
    );
    assert.equal(
      await evaluate(
        '!!document.querySelector(".chapter-canvas__header, .chapter-inspector__heading")',
      ),
      false,
    );
    let saved = await save();
    const map = saved.chapters.find((c) => c.type === "map")!;
    assert(map, "New map did not appear before choosing data");
    const chapterCount = saved.chapters.length;
    assert.equal(
      await evaluate(
        '!!document.querySelector(".chapter-item.is-active [data-tone=pending]")',
      ),
      true,
    );
    await shot("new-map-data");
    await click("Add layer");
    await until('!!document.querySelector("[role=dialog]")');
    await shot("data-modal");
    const modalBackground = await evaluate(
      'getComputedStyle(document.querySelector("[role=dialog]")).backgroundColor',
    );
    assert.notEqual(modalBackground, "rgba(0, 0, 0, 0)");
    await cdp!.send("Emulation.setDeviceMetricsOverride", {
      width: 390,
      height: 760,
      deviceScaleFactor: 1,
      mobile: false,
    });
    await cdp!.send("Emulation.setEmulatedMedia", {
      features: [{ name: "prefers-reduced-motion", value: "reduce" }],
    });
    await shot("data-modal-narrow");
    assert.equal(
      await evaluate(
        '(()=>{const r=document.querySelector("[role=dialog]").getBoundingClientRect();return r.width <= innerWidth && r.height <= innerHeight})()',
      ),
      true,
    );
    await cdp!.send("Emulation.setDeviceMetricsOverride", {
      width,
      height: 1000,
      deviceScaleFactor: 1,
      mobile: false,
    });
    await cdp!.send("Input.dispatchKeyEvent", {
      type: "keyDown",
      key: "Escape",
      code: "Escape",
      windowsVirtualKeyCode: 27,
    });
    await cdp!.send("Input.dispatchKeyEvent", {
      type: "keyUp",
      key: "Escape",
      code: "Escape",
      windowsVirtualKeyCode: 27,
    });
    await until('!document.querySelector("[role=dialog]")');
    assert.equal(
      await evaluate("document.activeElement?.textContent.trim()"),
      "Add layer",
    );
    await click("Add layer");
    await until('!!document.querySelector("[role=dialog]")');
    await upload("feedback-primary.geojson", [-81.69, 41.5]);
    await until(
      'document.querySelector(".story-map")?.dataset.mapReady === "true"',
      600,
    );
    await delay(1200);
    const order = await evaluate(
      '(()=>{const copy=document.querySelector(".story-copy"),map=document.querySelector(".story-map");return {text:copy.getBoundingClientRect().top,map:map.getBoundingClientRect().top}})()',
    );
    assert(order.text < order.map, "Editor map appears before its narrative");
    saved = await save();
    const primary = saved.sources[0]!;
    assert.equal(saved.chapters.length, chapterCount);
    await shot("map-content-order");
    await evaluate(
      'document.querySelector(".map-layer-style__settings").open = true',
    );
    await evaluate(
      `(()=>{const input=Array.from(document.querySelectorAll('input')).find(e=>e.getAttribute('aria-label')?.includes('legend title'));Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(input,'Three counties');input.dispatchEvent(new Event('input',{bubbles:true}));})()`,
    );
    await until(
      'document.querySelector(".story-map__legend strong")?.textContent === "Three counties"',
    );
    const legend = await evaluate(
      `(()=>{const el=document.querySelector('.story-map__legend strong');const r=el.getBoundingClientRect();return {text:el.textContent,width:r.width,height:r.height,display:getComputedStyle(el).display,visibility:getComputedStyle(el).visibility}})()`,
    );
    assert(
      legend.width > 0 && legend.height > 0 && legend.visibility === "visible",
      JSON.stringify(legend),
    );
    await shot("legend-title");
    await click("Add layer");
    assert.equal(
      await evaluate('!!document.querySelector("[role=dialog]")'),
      true,
    );
    await upload("feedback-overlay.geojson", [-81.68, 41.51]);
    saved = await save();
    const selected = saved.chapters.find((c) => c.id === map.id)!;
    assert("sourceId" in selected && selected.sourceId === primary.id);
    assert(
      "overlaySourceIds" in selected && selected.overlaySourceIds?.length === 1,
    );
    assert.equal(saved.chapters.length, chapterCount);
    await click("Add layer");
    await until('!!document.querySelector("input[type=search]")');
    const count = await evaluate(
      "Array.from(document.querySelectorAll('.project-data-item strong')).filter(e=>e.textContent==='feedback-overlay.geojson').length",
    );
    assert.equal(count, 1, "Duplicate raw and prepared library entry");
    await evaluate(
      "document.querySelector('input[type=search]').scrollIntoView({block:'center'})",
    );
    await shot("searchable-library");
    await evaluate(
      `Array.from(document.querySelectorAll('button')).find(b=>b.getAttribute('aria-label')?.includes('States and provinces')).click()`,
    );
    await until(
      '!document.querySelector("[role=dialog]") && !!document.querySelector(".chapter-inspector")',
    );
    await until(
      'document.querySelector(".story-map")?.dataset.mapReady === "true"',
      600,
    );
    await delay(5000);
    assert.equal(
      await evaluate("!!document.querySelector('.story-map__error')"),
      false,
      "Unsaved example failed to load",
    );
    await click("Map projection", false);
    await until(
      '!!Array.from(document.querySelectorAll("select")).find(s=>Array.from(s.options).some(o=>o.value==="globe"))',
    );
    await evaluate(
      "(()=>{const select=Array.from(document.querySelectorAll('select')).find(s=>Array.from(s.options).some(o=>o.value==='globe'));select.value='globe';select.dispatchEvent(new Event('change',{bubbles:true}));})()",
    );
    await evaluate(
      "Array.from(document.querySelectorAll('select')).find(s=>Array.from(s.options).some(o=>o.value==='globe')).scrollIntoView({block:'center'})",
    );
    await shot("projection-options");
    assert.equal(
      await evaluate("document.documentElement.scrollWidth <= innerWidth + 1"),
      true,
    );
    assert.equal(
      await evaluate(
        "getComputedStyle(document.querySelector('.author-panel')).height === '0px'",
      ),
      false,
    );
    // The saved local-only story includes the edited legend and uploaded overlay.
    await buildPublication({
      projectDirectory: join(root, "projects", story.id),
      outputDirectory: join(root, "publication"),
      viewerDirectory: resolve("dist/viewer"),
    });
    await go(`${origin}/publication/`);
    await until(
      'document.querySelector(".story-map__legend strong")?.textContent === "Three counties"',
      600,
    );
    await evaluate(
      'document.querySelector(".story-map__legend").scrollIntoView({block:"center"})',
    );
    await shot("published-legend");
    await writeFile(
      join(evidence, `authoring-${width}-results.json`),
      JSON.stringify(
        {
          newMapImmediate: true,
          dataModalOpaqueAndNarrow: true,
          escapeRestoresFocus: true,
          legendTitleInEditor: legend,
          legendTitleInPublication: "Three counties",
          overlayRetainsChapter: true,
          deduplicatedLibrary: true,
          unsavedExampleLoaded: true,
          narrativeBeforeMap: order,
          exceptions,
        },
        null,
        2,
      ),
    );
    assert.deepEqual(exceptions, []);
    console.log("Authoring feedback browser checks passed");
  } else {
    const requests: string[] = [];
    await cdp!.send("Network.enable");
    cdp!.events.push((m) => {
      if (
        m.method === "Network.requestWillBeSent" &&
        m.params.request.url.includes("/global.zarr/")
      )
        requests.push(m.params.request.url);
    });
    if (!published) {
      await go(`${origin}/stories/${story.id}`);
      await until(
        '!!Array.from(document.querySelectorAll("button")).find(b=>b.textContent.trim()==="Preview")',
      );
      await evaluate(
        'Array.from(document.querySelectorAll("button")).find(b=>b.textContent.trim()==="Preview").click()',
      );
      await until(
        'location.pathname.endsWith("/preview") && !!document.querySelector("#fields-intro")',
      );
    } else {
      await go(`${origin}/publication/`);
      await until('!!document.querySelector("#fields-intro")');
    }
    const copy = await evaluate(
      '(()=>{const e=document.querySelector("#fields-intro .story-copy"),s=e.closest("section");return {copy:e.getBoundingClientRect().width,section:s.getBoundingClientRect().width}})()',
    );
    assert(copy.copy / copy.section > 0.7, JSON.stringify(copy));
    assert(
      await evaluate("document.documentElement.scrollWidth <= innerWidth + 1"),
      "Page overflows horizontally",
    );
    await shot("preview-text");
    console.log("Preview and text passed");
    await evaluate(
      'document.querySelector("#fields-iowa-image").scrollIntoView({block:"center"})',
    );
    await evaluate('document.querySelector(".story-image__open").click()');
    await until('!!document.querySelector("dialog[open]")');
    await delay(600);
    assert(
      await evaluate('!!document.querySelector("dialog[open]")'),
      "Image closed after opening",
    );
    await shot("image-dialog");
    console.log("Image dialog passed");
    await evaluate('document.querySelector(".story-lightbox__close").click()');
    await until('!document.querySelector("dialog")');
    await evaluate(
      "new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))",
    );
    await evaluate(
      'document.querySelector("#fields-probability-chart").scrollIntoView({block:"center"})',
    );
    await until('!!document.querySelector(".story-chart__item")');
    await cdp!.send("Input.dispatchMouseEvent", {
      type: "mouseMoved",
      x: 1,
      y: 1,
    });
    await evaluate('document.querySelector(".story-chart__item").focus()');
    await delay(1000);

    await until(
      'document.querySelector(".story-chart__item").dataset.active === "true"',
    );
    await shot("chart-focus");
    console.log("Chart focus passed");
    // Confirm year changes fetch a new temporal chunk, not just a new label.
    await evaluate(
      'document.querySelector("#fields-map").scrollIntoView({block:"end"})',
    );
    await until(
      'document.querySelector("#fields-map .story-map")?.dataset.mapReady==="true"',
      600,
    );
    await delay(6000);
    await shot("map-2024");
    const firstYearRequests = requests.filter((url) => url.includes("/c/0/"));
    const beforeSwitch = requests.length;
    await evaluate(
      'document.querySelector("#fields-map input[type=range]").focus()',
    );
    await cdp!.send("Input.dispatchKeyEvent", {
      type: "keyDown",
      key: "End",
      code: "End",
      windowsVirtualKeyCode: 35,
    });
    await cdp!.send("Input.dispatchKeyEvent", {
      type: "keyUp",
      key: "End",
      code: "End",
      windowsVirtualKeyCode: 35,
    });
    await delay(6000);
    assert(
      requests.some((u) => u.includes("/c/0/")),
      "No first-year data requested",
    );
    assert(
      firstYearRequests.some((url) =>
        requests.slice(beforeSwitch).includes(url.replace("/c/0/", "/c/1/")),
      ),
      "No new second-year tile requested for the same map extent",
    );
    await shot("map-2025");
    await evaluate(
      'document.querySelector("#fields-iowa-scroll").scrollIntoView({block:"center"})',
    );
    await until(
      '!!document.querySelector(".story-scrolly .maplibregl-interactive")',
    );
    await delay(5000);
    await shot("guided-map");
    const rect = await evaluate(
      '(()=>{const r=document.querySelector(".story-scrolly .maplibregl-canvas").getBoundingClientRect();return {x:r.x+r.width*.8,y:Math.max(100,r.y+r.height*.5)}})()',
    );
    await cdp!.send("Input.dispatchMouseEvent", {
      type: "mousePressed",
      x: rect.x,
      y: rect.y,
      button: "left",
      clickCount: 1,
    });
    await cdp!.send("Input.dispatchMouseEvent", {
      type: "mouseMoved",
      x: rect.x - 120,
      y: rect.y + 40,
      button: "left",
      buttons: 1,
    });
    await cdp!.send("Input.dispatchMouseEvent", {
      type: "mouseReleased",
      x: rect.x - 120,
      y: rect.y + 40,
      button: "left",
      clickCount: 1,
    });
    await delay(1200);
    await shot("guided-map-panned");
    const errors = await evaluate(
      'Array.from(document.querySelectorAll(".story-map__error")).map(e=>e.textContent)',
    );
    assert.equal(errors.length, 0, JSON.stringify(errors));
    assert.equal(exceptions.length, 0, JSON.stringify(exceptions));
    if (!published) {
      await evaluate(
        'document.querySelector(".story-preview-bar button").click()',
      );
      await until(
        '!location.pathname.endsWith("/preview") && !!document.querySelector(".chapter-editor-shell")',
      );
    }
    await writeFile(
      join(
        evidence,
        `${published ? "published" : "preview"}-${width}-results.json`,
      ),
      JSON.stringify(
        {
          mode: published ? "publication" : "preview",
          sameTab: published ? null : true,
          imageDialog: true,
          chartFocus: true,
          textWidth: copy,
          temporalRequests: [...new Set(requests)],
          errors,
          exceptions,
        },
        null,
        2,
      ),
    );
    console.log("Feedback browser checks passed");
  }
} finally {
  cdp?.socket.close();
  if (chrome?.pid) process.kill(-chrome.pid, "SIGTERM");
  await vite.close();
  await service.close();
  await rm(root, {
    recursive: true,
    force: true,
    maxRetries: 3,
    retryDelay: 200,
  });
}
