import { parseStoryProject } from "../packages/story-schema/src/project.js";
/** Browser acceptance uses only disposable copies of repository fixtures. */
import { spawn } from "node:child_process";
import { mkdtemp, mkdir, cp, readFile, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { createServer } from "node:http";
import { setTimeout as delay } from "node:timers/promises";
import assert from "node:assert/strict";
import { buildPublication } from "../packages/publisher/src/build.js";
import { startLocalService } from "../apps/local-service/src/runtime.js";
import { serveEditorFile } from "../apps/local-service/src/static.js";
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

const root = await mkdtemp(join(tmpdir(), "earth-manual-proof-"));
const evidence = resolve("docs/review/manual-storytelling");
await mkdir(evidence, { recursive: true });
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
const manualNames = ["manual-article", "manual-map-led"];
const legacyFixtures = [
  { name: "legacy-editorial", fixture: "field-notes", theme: "editorial" },
  { name: "legacy-atlas", fixture: "illustrated-river", theme: "atlas" },
  { name: "legacy-illustrated", fixture: "illustrated-river", theme: "cng" },
];
const names = [...manualNames, ...legacyFixtures.map((item) => item.name)];
const server = createServer(async (req, res) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  const path = new URL(req.url!, "http://localhost").pathname;
  if (path === "/favicon.ico") {
    res.writeHead(204);
    res.end();
    return;
  }
  const parts = path.split("/").filter(Boolean);
  const name = parts.shift();
  if (!name || !names.includes(name)) {
    res.writeHead(404);
    res.end();
    return;
  }
  if (parts.join("/") === "neutral-style.json") {
    res.setHeader("Content-Type", "application/json");
    res.end(
      JSON.stringify({
        version: 8,
        sources: {},
        layers: [
          {
            id: "background",
            type: "background",
            paint: { "background-color": "#edf0e9" },
          },
        ],
      }),
    );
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
for (const name of names) {
  const legacy = legacyFixtures.find((item) => item.name === name);
  await cp(
    resolve("fixtures", legacy?.fixture ?? name),
    join(root, "projects", name),
    { recursive: true },
  );
  const file = join(root, "projects", name, "story.json");
  const project = JSON.parse(await readFile(file, "utf8"));
  if (legacy)
    project.publication = {
      ...project.publication,
      theme: legacy.theme,
      profile: "connected",
    };
  project.basemap = {
    id: "acceptance-neutral",
    label: "Neutral acceptance basemap",
    styleUrl: `${origin}/${name}/neutral-style.json`,
    attribution: null,
  };
  await writeFile(file, JSON.stringify(project));
  await buildPublication({
    projectDirectory: join(root, "projects", name),
    outputDirectory: join(root, "publications", name),
    viewerDirectory: resolve("dist/viewer"),
  });
}
const profile = join(root, "chrome");
await mkdir(profile);
const chrome = spawn(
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
let cdp: CdpClient | undefined;
const results: unknown[] = [];
try {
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
  assert(port, "Chrome debugger did not start");
  const target = (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, {
    method: "PUT",
  }).then((r) => r.json())) as { webSocketDebuggerUrl: string };
  cdp = await openCdp(target.webSocketDebuggerUrl);
  await cdp.send("Page.enable");
  await cdp.send("Runtime.enable");
  await cdp.send("Network.enable");

  let completedSaves = 0;
  const savingRequests = new Set<string>();
  cdp.events.push((message) => {
    if (
      message.method === "Network.requestWillBeSent" &&
      message.params.request.method === "PUT" &&
      /\/api\/projects\/[^/]+$/.test(message.params.request.url)
    )
      savingRequests.add(message.params.requestId);
    if (
      message.method === "Network.loadingFinished" &&
      savingRequests.delete(message.params.requestId)
    )
      completedSaves++;
  });
  const errors: string[] = [];
  cdp.events.push((message) => {
    if (message.method === "Runtime.exceptionThrown")
      errors.push(message.params.exceptionDetails.text);
  });
  const evaluate = async (expression: string) => {
    const result = await cdp!.send("Runtime.evaluate", {
      expression,
      awaitPromise: true,
      returnByValue: true,
    });
    if (result.exceptionDetails)
      throw new Error(JSON.stringify(result.exceptionDetails));
    return result.result.value;
  };
  const until = async (expression: string) => {
    for (let i = 0; i < 150; i++) {
      if (await evaluate(expression)) return;
      await delay(100);
    }
    console.log(await evaluate("document.body.innerText"));
    throw new Error(`Timed out: ${expression}`);
  };
  const navigate = async (url: string) => {
    await cdp!.send("Page.navigate", { url });
    await until(
      'document.readyState === "complete" && !!document.querySelector("main, .editor-shell")',
    );
    await delay(700);
  };
  const screenshot = async (name: string) => {
    const result = await cdp!.send("Page.captureScreenshot", {
      format: "png",
      captureBeyondViewport: false,
    });
    await writeFile(
      join(evidence, name + ".png"),
      Buffer.from(result.data, "base64"),
    );
  };
  for (const width of [1440, 390, 768, 1024]) {
    await cdp.send("Emulation.setDeviceMetricsOverride", {
      width,
      height: 900,
      deviceScaleFactor: 1,
      mobile: false,
    });
    for (const name of manualNames) {
      await navigate(`${origin}/${name}/`);
      assert(
        await evaluate(
          'document.querySelector(".story-publication--article") !== null',
        ),
      );
      assert(
        await evaluate(
          "document.documentElement.scrollWidth <= innerWidth + 1",
        ),
        `${name} overflows at ${width}`,
      );
      if (name === "manual-article") {
        assert(
          await evaluate(
            'document.querySelector(".story-copy").getBoundingClientRect().top < innerHeight',
          ),
          "Opening below fold",
        );
        await evaluate(
          'document.querySelector(".story-chapter--map").scrollIntoView()',
        );
        await until(
          '!!document.querySelector(".story-map[data-map-ready=true] canvas")',
        );
        await delay(500);
        assert(
          await evaluate('!document.querySelector(".story-map__error")'),
          "Map source failed",
        );
        if (width === 1440 || width === 390)
          await screenshot(`${name}-map-${width}`);
        const before = await evaluate("scrollY");
        const bounds = await evaluate(
          '(()=>{const r=document.querySelector(".story-map").getBoundingClientRect();return {x:r.x+r.width/2,y:Math.max(10,r.y+100)}})()',
        );
        await cdp.send("Input.dispatchMouseEvent", {
          type: "mouseWheel",
          x: bounds.x,
          y: bounds.y,
          deltaX: 0,
          deltaY: 300,
        });
        await delay(400);
        assert((await evaluate("scrollY")) > before, "Map trapped scrolling");
        await evaluate("scrollTo(0,0)");
        await delay(100);
      }
      if (width === 1440 || width === 390) await screenshot(`${name}-${width}`);
      results.push({ name, width, overflow: false });
    }
  }
  await cdp.send("Emulation.setEmulatedMedia", {
    features: [{ name: "prefers-reduced-motion", value: "reduce" }],
  });
  await navigate(`${origin}/manual-map-led/`);
  await until('!!document.querySelector("a.story-interaction-skip")');
  await evaluate('document.querySelector("a.story-interaction-skip").focus()');
  await cdp.send("Input.dispatchKeyEvent", {
    type: "keyDown",
    key: "Enter",
    code: "Enter",
    windowsVirtualKeyCode: 13,
  });
  await cdp.send("Input.dispatchKeyEvent", {
    type: "keyUp",
    key: "Enter",
    code: "Enter",
    windowsVirtualKeyCode: 13,
  });
  await delay(200);
  assert(await evaluate('location.hash.startsWith("#tour-end-")'));
  await evaluate('document.getElementById("closing").scrollIntoView()');
  assert(
    await evaluate(
      'document.getElementById("closing").getBoundingClientRect().top < innerHeight',
    ),
  );
  results.push({ reducedMotion: "closing and skip target reachable" });
  await cdp.send("Emulation.setDeviceMetricsOverride", {
    width: 1440,
    height: 900,
    deviceScaleFactor: 1,
    mobile: false,
  });
  await navigate(`${service.origin}/stories/manual-article`);
  await until(
    'Array.from(document.querySelectorAll("button")).some(b=>b.textContent.trim()==="Preview")',
  );
  const click = async (text: string) =>
    evaluate(
      `(()=>{const b=Array.from(document.querySelectorAll('button,summary')).find(b=>b.textContent.trim()===${JSON.stringify(text)});if(!b)throw Error('Missing control '+${JSON.stringify(text)});b.click()})()`,
    );
  const save = async () => {
    const before = completedSaves;
    await click("Save");
    for (let i = 0; i < 150 && completedSaves === before; i++) await delay(100);
    assert(completedSaves > before, "Save request did not finish");
    await until(
      `Array.from(document.querySelectorAll('button')).some(b=>b.textContent.trim()==='Save'&&b.disabled)`,
    );
  };
  await screenshot("editor-1440");
  // Expand preserves the live canvas. Immediate Save flushes a real drag.
  await evaluate(
    `Array.from(document.querySelectorAll('.chapter-link')).find(b=>b.textContent.includes('Explore the forest boundaries')).click()`,
  );
  await until(
    '!!document.querySelector(".chapter-canvas .story-map[data-map-ready=true]")',
  );
  await evaluate(
    `window.__manualCanvas=document.querySelector('.chapter-canvas canvas')`,
  );
  const originalMapWidth = await evaluate(
    "document.querySelector('.chapter-canvas canvas').getBoundingClientRect().width",
  );
  await click("Expand map");
  await delay(500);
  await screenshot("expanded-map-1440");
  const expandedGeometry = await evaluate(
    `(()=>{const selectors=['.chapter-editor-shell','.chapter-editor-shell__panel--canvas','.chapter-canvas','.story-chapter--focused','.story-map','.chapter-canvas canvas'];return Object.fromEntries(selectors.map(selector=>{const e=document.querySelector(selector),r=e.getBoundingClientRect();return [selector,{width:r.width,height:r.height,grid:getComputedStyle(e).gridTemplateColumns,display:getComputedStyle(e).display}]}))})()`,
  );
  assert(
    expandedGeometry[".chapter-canvas canvas"].width > originalMapWidth + 100,
    `Expanded map must grow: ${JSON.stringify({ originalMapWidth, expandedGeometry })}`,
  );

  assert(
    await evaluate(
      `window.__manualCanvas === document.querySelector('.chapter-canvas canvas')`,
    ),
  );
  await screenshot("expanded-map-1440");
  const bounds = await evaluate(
    `(()=>{const r=document.querySelector('.chapter-canvas canvas').getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()`,
  );
  await cdp.send("Input.dispatchMouseEvent", {
    type: "mousePressed",
    button: "left",
    clickCount: 1,
    x: bounds.x,
    y: bounds.y,
  });
  for (let step = 1; step <= 4; step++) {
    await cdp.send("Input.dispatchMouseEvent", {
      type: "mouseMoved",
      button: "left",
      buttons: 1,
      x: bounds.x + (90 * step) / 4,
      y: bounds.y + (25 * step) / 4,
    });
    await delay(20);
  }
  await cdp.send("Input.dispatchMouseEvent", {
    type: "mouseReleased",
    button: "left",
    clickCount: 1,
    x: bounds.x + 90,
    y: bounds.y + 25,
  });
  await save();
  const moved = parseStoryProject(
    JSON.parse(
      await readFile(join(root, "projects/manual-article/story.json"), "utf8"),
    ),
  );
  assert.notDeepEqual(
    moved.chapters.find((c: any) => c.id === "places").camera.center,
    [-121.5, 46.2],
  );
  await cdp.send("Input.dispatchKeyEvent", {
    type: "keyDown",
    key: "Escape",
    code: "Escape",
    windowsVirtualKeyCode: 27,
  });
  await cdp.send("Input.dispatchKeyEvent", {
    type: "keyUp",
    key: "Escape",
    code: "Escape",
    windowsVirtualKeyCode: 27,
  });
  assert(
    await evaluate(`document.activeElement.textContent.trim()==='Expand map'`),
  );
  // Hide a layer locally, then verify source defaults were not changed.
  await evaluate(
    `document.querySelector('.map-layer-style input[type=checkbox]').click()`,
  );
  await save();
  const styled = parseStoryProject(
    JSON.parse(
      await readFile(join(root, "projects/manual-article/story.json"), "utf8"),
    ),
  );
  assert.equal(
    styled.chapters.find((c: any) => c.id === "places").layerOverrides[
      "roadless-national"
    ].visible,
    false,
  );
  assert.deepEqual(styled.sources, moved.sources);
  results.push({
    mapEditor:
      "expand, canvas continuity, drag then immediate Save, Escape focus return and local visibility verified",
  });
  // Real editor save through the loopback service, then same-tab reader preview.
  await evaluate(
    `(()=>{const b=Array.from(document.querySelectorAll('button')).find(b=>b.getAttribute('aria-label')?.includes('Story settings')||b.textContent.trim().startsWith('Story settings'));if(!b)throw Error('Missing story settings');b.click()})()`,
  );
  await until('!!document.querySelector(".story-settings")');
  await click("Labs");
  await until(
    'Array.from(document.querySelectorAll("button")).some(b=>b.textContent.trim()==="Enhance with AI")',
  );
  await evaluate(
    `(()=>{const input=Array.from(document.querySelectorAll('input')).find(i=>i.value==='Forests, viewed closely');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(input,'A saved manual story');input.dispatchEvent(new Event('input',{bubbles:true}));})()`,
  );
  await click("Preview");
  await until(
    'location.pathname.endsWith("/preview") && !!document.querySelector("h1")',
  );
  const saved = parseStoryProject(
    JSON.parse(
      await readFile(join(root, "projects/manual-article/story.json"), "utf8"),
    ),
  );
  assert.equal(saved.metadata.title, "A saved manual story");
  await navigate(`${service.origin}/stories/manual-article/preview`);
  assert(
    await evaluate(
      'document.querySelector("h1").textContent === "A saved manual story"',
    ),
  );
  await screenshot("saved-preview-1440");
  results.push({
    editor:
      "Labs, edit, save, same-tab navigation and current preview verified",
  });
  await buildPublication({
    projectDirectory: join(root, "projects/manual-article"),
    outputDirectory: join(root, "publications/manual-article"),
    viewerDirectory: resolve("dist/viewer"),
  });
  await navigate(`${origin}/manual-article/`);
  assert(
    await evaluate(
      'document.querySelector("h1").textContent === "A saved manual story"',
    ),
  );
  // At 200% rendered zoom, text and visuals stay within the layout viewport.
  await evaluate('document.body.style.zoom="2"');
  assert(
    await evaluate("document.documentElement.scrollWidth <= innerWidth + 1"),
  );
  await screenshot("article-200-percent");
  await evaluate('document.body.style.zoom=""');
  await navigate(`${service.origin}/stories/manual-map-led`);
  await evaluate(
    `Array.from(document.querySelectorAll('.chapter-link')).find(b=>b.textContent.includes('Around Mount Adams')).click()`,
  );
  await until('!!document.querySelector(".guided-stops")');
  await click("Capture new stop");
  await save();
  const tour = parseStoryProject(
    JSON.parse(
      await readFile(join(root, "projects/manual-map-led/story.json"), "utf8"),
    ),
  );
  assert.equal(
    tour.chapters.filter((c: any) => c.type === "scrolly").length,
    4,
  );
  assert.deepEqual(tour.chapters.find((c: any) => c.id === "stop-1").camera, {
    center: [-121.5, 46.2],
    zoom: 6,
    bearing: 0,
    pitch: 0,
  });
  await screenshot("guided-stop-editor-1440");
  await cdp.send("Emulation.setDeviceMetricsOverride", {
    width: 390,
    height: 844,
    deviceScaleFactor: 1,
    mobile: false,
  });
  await navigate(`${service.origin}/stories/manual-article`);
  assert(
    await evaluate("document.documentElement.scrollWidth <= innerWidth + 1"),
  );
  assert(
    await evaluate(
      `(()=>{const controls=Array.from(document.querySelectorAll('.editor-topbar > button,.editor-topbar .publish-menu > button')).map(e=>e.getBoundingClientRect()).sort((a,b)=>a.left-b.left);return controls.every((r,i)=>!i||controls[i-1].right<=r.left+1)})()`,
    ),
    "Mobile header controls overlap",
  );
  await screenshot("editor-390");
  results.push({
    publication: "saved draft matches rebuilt publication",
    zoom: "200% without page overflow",
    guidedEditor: "capture adds one stop without overwriting the original",
    narrowEditor: "390px without page overflow",
  });
  for (const legacy of legacyFixtures) {
    for (const width of [1440, 390]) {
      await cdp.send("Emulation.setDeviceMetricsOverride", {
        width,
        height: 900,
        deviceScaleFactor: 1,
        mobile: false,
      });
      await navigate(`${origin}/${legacy.name}/`);
      assert(
        await evaluate(
          `!!document.querySelector('.story-publication--${legacy.theme}')`,
        ),
      );
      assert(
        await evaluate(
          '!document.querySelector(".story-publication--article")',
        ),
      );
      assert(
        await evaluate(
          "document.documentElement.scrollWidth <= innerWidth + 1",
        ),
      );
      await screenshot(`${legacy.name}-${width}`);
    }
  }
  results.push({
    legacy:
      "Field Journal, Atlas and illustrated reader render at 1440px and 390px without Article styling or overflow",
  });
  assert.deepEqual(errors, [], "Browser runtime exceptions");
  await writeFile(
    join(evidence, "browser-results.json"),
    JSON.stringify({ results, errors }, null, 2) + "\n",
  );
  console.log(JSON.stringify({ results, errors }, null, 2));
} finally {
  cdp?.socket.close();
  if (chrome.pid) process.kill(-chrome.pid, "SIGTERM");
  await service.close();
  await new Promise<void>((resolve) => server.close(() => resolve()));
  await rm(root, {
    recursive: true,
    force: true,
    maxRetries: 3,
    retryDelay: 200,
  });
}
