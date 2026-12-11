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
  createArtworkScene,
  sceneSchema,
  type GenerationProvider,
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
// A hidden foreground duplicate must never steal the visible object's pointer input.
const openingScene = resolveArtworkScene(fixture, {
  kind: "chapter",
  id: "opening",
});
openingScene.layers.push({
  ...structuredClone(openingScene.layers[0]!),
  id: "hidden-front",
  name: "Hidden foreground",
  hidden: true,
});
await mkdir(store.root, { recursive: true });
await cp("fixtures/illustration-workflow", join(store.root, fixture.id), {
  recursive: true,
});
await writeFile(
  join(store.root, fixture.id, "story.json"),
  JSON.stringify(fixture),
);
let generationCalls = 0;
const provider: GenerationProvider = {
  configured: true,
  plan: async () => {
    throw new Error("This proof uses scoped artwork only.");
  },
  planArtwork: async (_brief, _references, _signal, source, scope) => {
    generationCalls++;
    assert.deepEqual(scope.replacementTargets, [
      { kind: "chapter", id: "opening" },
      { kind: "chapter", id: "ending" },
    ]);
    return {
      groups: scope.replacementTargets.map((target) => {
        const scene = createArtworkScene(
          sceneSchema.parse({
            width: 1000,
            height: 600,
            layers: [
              {
                id: "new-shape",
                kind: "path",
                pathData: "M 0 0 L 1 0 L .5 1 Z",
                keyframes: [
                  { at: 0, x: 0, y: 0, scale: 1, opacity: 1, reveal: 1 },
                  { at: 1, x: 0.04, y: 0, scale: 1, opacity: 1, reveal: 1 },
                ],
              },
            ],
          }),
          `mock-scene-${target.id}`,
          `Revised ${target.id}`,
        );
        return {
          id: `mock-${target.id}`,
          reason: `A clearer illustration for ${target.id}`,
          scenes: [scene],
          removeTargets: [target],
          placements: [
            {
              kind: "chapter" as const,
              chapterId: target.id,
              sceneId: scene.id,
              alt: scene.name,
              caption: "Synthetic verification artwork",
            },
          ],
          insertedChapters: [],
          textEdits: [],
        };
      }),
      warnings: [
        "Explicit mock: this verifies workflow, not artistic quality.",
      ],
      usage: { provider: "mock", calls: 1 },
    };
  },
};
const service = await startLocalService(
  {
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
  },
  { generationProvider: provider },
);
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
        throw new Error(
          `Browser condition timed out: ${expression}\n${await evaluate("document.body.innerText")}`,
        );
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
      `(()=>{const el=document.querySelector('[data-artwork-kind="${kind}"] [data-layer-id="${id}"]');if(!el)throw Error('Missing artwork');el.scrollIntoView({block:'center'});const r=el.getBoundingClientRect();return {x:${id === "new-shape" ? "(r.left+r.right)/2" : "r.right-12"},y:r.top+12};})()`,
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
  await button("Select Hidden foreground");
  await until(
    `!!document.querySelector('[data-artwork-kind="chapter"] [data-layer-id="hidden-front"][data-artwork-selected="true"]')`,
  );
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
  // Add a second independent target to the disposable fixture, then exercise review and recovery.
  saved = await store.save(fixture.id, {
    ...saved,
    chapters: [
      ...saved.chapters,
      {
        id: "ending",
        type: "illustrated",
        title: "At the coast",
        narrative: "Original ending",
        sceneId: fixture.artworkScenes[0]!.id,
        alt: "Coast",
        caption: "",
      },
    ],
  });
  const beforeEnhancement = structuredClone(saved);
  cdp.events.push((event) => {
    if (event.method !== "Fetch.requestPaused") return;
    const path = new URL(event.params.request.url).pathname;
    const data = path.endsWith("/models")
      ? [{ id: "explicit-mock", label: "Explicit verification mock" }]
      : {
          configured: true,
          pending: false,
          activeAccount: "mock",
          accounts: [{ id: "mock", label: "Verification mock" }],
          error: null,
        };
    void cdp.send("Fetch.fulfillRequest", {
      requestId: event.params.requestId,
      responseCode: 200,
      responseHeaders: [{ name: "content-type", value: "application/json" }],
      body: Buffer.from(JSON.stringify(data)).toString("base64"),
    });
  });
  await cdp.send("Fetch.enable", {
    patterns: [
      { urlPattern: `${service.origin}/api/generation/connection` },
      { urlPattern: `${service.origin}/api/generation/models` },
    ],
  });
  await cdp.send("Page.navigate", {
    url: `${service.origin}/stories/${fixture.id}/enhance`,
  });
  await until(
    `!![...document.querySelectorAll('label')].find(l=>l.textContent.trim()==='Artwork action')`,
  );
  await evaluate(
    `(()=>{const el=[...document.querySelectorAll('label')].find(l=>l.textContent.trim()==='Artwork action').control;el.value='replace';el.dispatchEvent(new Event('change',{bubbles:true}));})()`,
  );
  for (const id of ["opening", "ending"])
    await evaluate(
      `document.querySelector('[data-artwork-target="chapter:${id}"] input').click()`,
    );
  await until(
    `[...document.querySelectorAll('button')].some(b=>b.textContent.trim()==='Generate visual enhancements' && !b.disabled)`,
  );
  await button("Generate visual enhancements");
  await until(
    `document.querySelectorAll('.artwork-change-card').length === 2 && !document.querySelector('.artwork-change-card input').disabled`,
  );
  const jobId = await evaluate(`location.pathname.split('/').at(-1)`);
  await evaluate(
    `(()=>{const card=[...document.querySelectorAll('.artwork-change-card')].find(c=>c.textContent.includes('At the coast'));card.querySelector('input').click();})()`,
  );
  await until(
    `document.querySelectorAll('.artwork-change-card input:checked').length === 1 && [...document.querySelectorAll('button')].some(b=>b.textContent.trim()==='Apply to story' && !b.disabled)`,
  );
  const ready = await fetch(
    `${service.origin}/api/generation/jobs/${jobId}`,
  ).then((r) => r.json());
  assert.deepEqual(ready.artworkChanges.selectedIds, ["mock-opening"]);
  assert.deepEqual(await store.read(fixture.id), beforeEnhancement);
  const reviewed = await fetch(
    `${service.origin}/api/generation/jobs/${jobId}/preview`,
  ).then((r) => r.json());
  assert.equal(reviewed.chapters[0].scene.layers[0].id, "new-shape");
  await button("Apply to story");
  await until(
    `location.pathname === '/stories/${fixture.id}' && !!document.querySelector('[data-artwork-kind="sequence"]')`,
  );
  saved = await store.read(fixture.id);
  assert.equal(
    resolveArtworkScene(saved, { kind: "chapter", id: "opening" }).id,
    "mock-scene-opening",
  );
  assert.deepEqual(saved.chapters[1], beforeEnhancement.chapters[1]);
  assert.deepEqual(saved.sources, beforeEnhancement.sources);
  const appliedPublication = await buildLatestPublication({
    projectDirectory: store.projectPath(fixture.id),
    viewerDirectory: resolve("dist/viewer"),
  });
  const appliedManifest = JSON.parse(
    await readFile(
      join(appliedPublication.directory, "publication.json"),
      "utf8",
    ),
  );
  assert.equal(appliedManifest.chapters[0].scene.layers[0].id, "new-shape");
  assert.equal(appliedManifest.chapters[1].scene.layers[0].id, "old-shape");
  await rm(appliedPublication.directory, { recursive: true, force: true });
  const discarded = await fetch(
    `${service.origin}/api/generation/jobs/${jobId}`,
    { method: "DELETE", headers: { origin: service.origin } },
  );
  assert.equal(discarded.status, 200);
  saved.chapters[1]!.narrative = "Later author prose survives recovery";
  saved = await store.save(fixture.id, saved);
  await cdp.send("Page.reload");
  await until(
    `!!document.querySelector('[data-artwork-kind="chapter"] [data-layer-id="new-shape"]')`,
  );
  await selectArtwork("chapter", "new-shape");
  await until(
    `[...document.querySelectorAll('button')].some(b=>b.textContent.trim()==='Restore previous artwork')`,
  );
  await button("Restore previous artwork");
  await until(
    `document.body.textContent.includes('Previous artwork restored in your draft')`,
  );
  await button("Undo artwork");
  await button("Redo artwork");
  await button("Save");
  const recoveryDeadline = Date.now() + 10000;
  while (
    resolveArtworkScene(await store.read(fixture.id), {
      kind: "chapter",
      id: "opening",
    }).id !==
    resolveArtworkScene(beforeEnhancement, { kind: "chapter", id: "opening" })
      .id
  ) {
    if (Date.now() > recoveryDeadline) throw Error("Recovery did not save");
    await new Promise((r) => setTimeout(r, 100));
  }
  saved = await store.read(fixture.id);
  assert.equal(
    saved.chapters[1]!.narrative,
    "Later author prose survives recovery",
  );
  assert.deepEqual(saved.sources, beforeEnhancement.sources);
  assert.equal(generationCalls, 1);
  await cdp.send("Fetch.disable");
  await cdp.send("Emulation.setDeviceMetricsOverride", {
    width: 390,
    height: 844,
    deviceScaleFactor: 1,
    mobile: true,
  });
  await cdp.send("Emulation.setEmulatedMedia", {
    features: [{ name: "prefers-reduced-motion", value: "reduce" }],
  });
  await until(
    `[...document.querySelectorAll('button')].some(b=>b.textContent.trim()==='Edit')`,
  );
  await button("Edit");
  await evaluate(
    `new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))`,
  );
  await evaluate(
    `(()=>{const el=[...document.querySelectorAll('.es-inspector-section')].find(e=>e.querySelector('p')?.textContent==='Artwork');el?.scrollIntoView({block:'start'});window.scrollTo(0,0);})()`,
  );
  await evaluate(
    `new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))`,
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
        scopedSelectionAndRecovery: true,
        generationCalls,
        provider: "explicit mock; no artistic quality claim",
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
