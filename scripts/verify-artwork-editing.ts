import assert from "node:assert/strict";
import { createServer, type Server } from "node:http";
import {
  serveEditorFile,
  staticNotFound,
} from "../apps/local-service/src/static.js";
import { spawn } from "node:child_process";
import { cp, mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { ProjectStore } from "@earth-stories/project-store";
import { buildLatestPublication } from "@earth-stories/publisher";
import {
  resolveArtworkScene,
  parseStoryProject,
} from "@earth-stories/story-schema";
import { startLocalService } from "../apps/local-service/src/runtime.js";
import { openCdp, waitForDebugger } from "./browser-proof.js";

const root = await mkdtemp(join(tmpdir(), "earth-artwork-proof-"));
const store = new ProjectStore(join(root, "projects"));
const fixture = parseStoryProject(
  JSON.parse(
    await readFile("fixtures/illustration-workflow/story.json", "utf8"),
  ),
);
await mkdir(store.root, { recursive: true });
await cp("fixtures/illustration-workflow", join(store.root, fixture.id), {
  recursive: true,
});
const service = await startLocalService({
  host: "127.0.0.1",
  port: 0,
  projectsDirectory: store.root,
  viewerDirectory: resolve("dist/viewer"),
  editorDirectory: resolve("dist/editor"),
  conversion: {
    pixiExecutable: join(root, "pixi"),
    manifestDirectory: root,
    workerDirectory: root,
    pixiHome: null,
  },
  credentials: {
    read: async () => null,
    write: async () => {},
    clear: async () => {},
  },
  capabilityToken: null,
});
const profile = join(root, "browser");
await mkdir(profile);
const chrome = spawn(
  process.env.CHROME_PATH ?? "/usr/bin/google-chrome",
  [
    "--headless=new",
    "--no-sandbox",
    "--disable-dev-shm-usage",
    "--disable-background-networking",
    "--disable-component-update",
    "--disable-extensions",
    "--no-first-run",
    "--remote-debugging-port=0",
    `--user-data-dir=${profile}`,
    "about:blank",
  ],
  { stdio: ["ignore", "ignore", "pipe"] },
);
let client: Awaited<ReturnType<typeof openCdp>> | undefined;
let publicationServer: Server | undefined;
try {
  const endpoint = await waitForDebugger(chrome, profile);
  const page = (await fetch(
    `http://${new URL(endpoint).host}/json/new?about:blank`,
    { method: "PUT" },
  ).then((r) => r.json())) as { webSocketDebuggerUrl: string };
  const cdp = (client = await openCdp(page.webSocketDebuggerUrl));
  await cdp.send("Page.enable");
  await cdp.send("Runtime.enable");
  await cdp.send("Emulation.setDeviceMetricsOverride", {
    width: 1440,
    height: 900,
    deviceScaleFactor: 1,
    mobile: false,
  });
  const evaluate = async (expression: string) => {
    const result = await cdp.send("Runtime.evaluate", {
      expression,
      returnByValue: true,
      awaitPromise: true,
    });
    if (result.exceptionDetails)
      throw new Error(
        result.exceptionDetails.exception?.description ??
          result.exceptionDetails.text,
      );
    return result.result.value;
  };
  const until = async (expression: string) => {
    const deadline = Date.now() + 20000;
    while (!(await evaluate(expression))) {
      if (Date.now() > deadline)
        throw new Error(`Browser condition timed out: ${expression}`);
      await new Promise((r) => setTimeout(r, 100));
    }
  };
  const button = async (name: string) =>
    evaluate(
      `(()=>{const b=[...document.querySelectorAll('button')].find(b=>b.textContent.trim()===${JSON.stringify(name)}||b.getAttribute('aria-label')===${JSON.stringify(name)});if(!b)throw Error('Missing button '+${JSON.stringify(name)});b.click();return true})()`,
    );
  const input = async (label: string, value: string) =>
    evaluate(
      `(()=>{const l=[...document.querySelectorAll('label')].find(l=>l.textContent.trim()===${JSON.stringify(label)});const el=l?.control ?? document.getElementById(l?.htmlFor);if(!el)throw Error('Missing input '+${JSON.stringify(label)});Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(el,${JSON.stringify(value)});el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}));return true})()`,
    );
  const selectArtwork = async (kind: string, id: string) => {
    const point = await evaluate(
      `(()=>{const el=document.querySelector('[data-artwork-kind="${kind}"] [data-layer-id="${id}"]');if(!el)throw Error('Missing artwork');el.scrollIntoView({block:'center'});const r=el.getBoundingClientRect();return {x:r.right-12,y:r.top+12};})()`,
    );
    await cdp.send("Input.dispatchMouseEvent", {
      type: "mousePressed",
      ...point,
      button: "left",
      clickCount: 1,
    });
    await cdp.send("Input.dispatchMouseEvent", {
      type: "mouseReleased",
      ...point,
      button: "left",
      clickCount: 1,
    });
  };
  await cdp.send("Page.navigate", {
    url: `${service.origin}/stories/${fixture.id}`,
  });
  await until(
    `!!document.querySelector('[data-artwork-kind="sequence"] [data-layer-id="original-image"]')`,
  );
  await selectArtwork("sequence", "original-image");
  await until(
    `!!document.querySelector('[data-artwork-kind="sequence"] [data-layer-id="original-image"][data-artwork-selected="true"]')`,
  );
  await input("Horizontal position", "0.2");
  await button("Undo artwork");
  await until(
    `document.querySelector('[data-artwork-kind="sequence"] [data-layer-id="original-image"]').getAttribute('transform').startsWith('translate(0 ')`,
  );
  await input("Horizontal position", "0.2");
  await button("Save");
  const savedDeadline = Date.now() + 10000;
  while (
    resolveArtworkScene(await store.read(fixture.id), {
      kind: "sequence",
      id: "fjord-sequence",
    }).layers[0]!.x !== 0.2
  ) {
    if (Date.now() > savedDeadline) throw Error("Save did not persist artwork");
    await new Promise((r) => setTimeout(r, 100));
  }
  let saved = await store.read(fixture.id);
  assert.deepEqual(saved.artworkScenes[0], fixture.artworkScenes[0]);
  await selectArtwork("chapter", "old-shape");
  await until(
    `!!document.querySelector('[data-artwork-kind="chapter"] [data-layer-id="old-shape"][data-artwork-selected="true"]')`,
  );
  // Reuse deliberately shares the existing scene; making a copy isolates this placement.
  await evaluate(
    `(()=>{const s=[...document.querySelectorAll('summary')].find(s=>s.textContent==='Use existing scene');s.click();})()`,
  );
  await evaluate(
    `(()=>{const label=[...document.querySelectorAll('label')].find(l=>l.textContent.trim()==='Existing scene');const el=label.control;el.value=${JSON.stringify(fixture.artworkScenes[1]!.id)};el.dispatchEvent(new Event('change',{bubbles:true}));})()`,
  );
  await button("Use selected scene here");
  await until(
    `document.body.textContent.includes('Changes to this shared scene affect every use')`,
  );
  await button("Make a copy here");
  await button("Save");
  await new Promise((r) => setTimeout(r, 400));
  saved = await store.read(fixture.id);
  assert.notEqual(
    resolveArtworkScene(saved, { kind: "chapter", id: "opening" }).id,
    resolveArtworkScene(saved, { kind: "sequence", id: "fjord-sequence" }).id,
  );
  assert.deepEqual(saved.sources, fixture.sources);
  assert.equal(saved.chapters[0]!.narrative, fixture.chapters[0]!.narrative);
  await cdp.send("Page.reload");
  await until(
    `!!document.querySelector('[data-artwork-kind="sequence"] [data-layer-id="original-image"]')`,
  );
  await cdp.send("Emulation.setDeviceMetricsOverride", {
    width: 390,
    height: 844,
    deviceScaleFactor: 1,
    mobile: true,
  });
  await cdp.send("Emulation.setEmulatedMedia", {
    features: [{ name: "prefers-reduced-motion", value: "reduce" }],
  });
  await evaluate(
    `(()=>{const el=[...document.querySelectorAll('h2,h3')].find(e=>e.textContent==='Artwork');el?.scrollIntoView({block:'start'});})()`,
  );
  const capture = await cdp.send("Page.captureScreenshot", { format: "png" });
  await writeFile(
    join(root, "narrow-reduced-motion.png"),
    Buffer.from(capture.data, "base64"),
  );
  const publication = await buildLatestPublication({
    projectDirectory: store.projectPath(fixture.id),
    viewerDirectory: resolve("dist/viewer"),
  });
  const manifest = JSON.parse(
    await readFile(join(publication.directory, "publication.json"), "utf8"),
  );
  assert.equal(manifest.visualSequences[0].scene.layers[0].x, 0.2);
  assert.deepEqual(
    manifest.chapters.map((c: { id: string }) => c.id),
    saved.chapters.map((c) => c.id),
  );
  // Both the editor reader preview and the independent static publication use the shared viewer.
  await cdp.send("Page.navigate", {
    url: `${service.origin}/stories/${fixture.id}/preview`,
  });
  await until(`!!document.querySelector('svg[data-artwork-kind="sequence"]')`);
  assert.equal(
    await evaluate(`!!document.querySelector('[data-artwork-handle]')`),
    false,
  );
  publicationServer = createServer((request, response) => {
    void serveEditorFile(
      request,
      response,
      publication.directory,
      new URL(request.url ?? "/", "http://localhost").pathname === "/"
        ? "index.html"
        : new URL(request.url ?? "/", "http://localhost").pathname.slice(1),
    ).then((served) => {
      if (served !== "served") staticNotFound(response);
    });
  });
  await new Promise<void>((r) => publicationServer!.listen(0, "127.0.0.1", r));
  const address = publicationServer.address();
  if (!address || typeof address === "string")
    throw new Error("No publication port");
  await cdp.send("Page.navigate", {
    url: `http://127.0.0.1:${address.port}/index.html`,
  });
  await until(`!!document.querySelector('svg[data-artwork-kind="sequence"]')`);
  assert.equal(
    await evaluate(`!!document.querySelector('[data-artwork-handle]')`),
    false,
  );
  console.log(
    JSON.stringify(
      {
        status: "passed",
        projectId: fixture.id,
        selectedTarget: "sequence:fjord-sequence",
        preservedNestedScene: true,
        sharedCopy: true,
        publicationVerified: true,
        screenshot: join(root, "narrow-reduced-motion.png"),
      },
      null,
      2,
    ),
  );
} finally {
  client?.socket.close();
  chrome.kill("SIGTERM");
  await new Promise<void>((r) => {
    if (chrome.exitCode !== null) return r();
    chrome.once("exit", () => r());
    setTimeout(() => {
      chrome.kill("SIGKILL");
      r();
    }, 2000).unref();
  });
  if (publicationServer) {
    publicationServer.closeAllConnections();
    await new Promise<void>((r) => publicationServer!.close(() => r()));
  }
  await service.close();
  await rm(profile, { recursive: true, force: true });
  await rm(join(root, "projects"), { recursive: true, force: true });
}
