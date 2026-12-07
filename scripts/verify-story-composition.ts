/** Real-browser proof using synthetic local artwork/data, with all network requests intercepted. */
import { readFile, writeFile, mkdir, readdir } from "node:fs/promises";
import { resolve, join, extname } from "node:path";
import { createCanvas } from "@napi-rs/canvas";
import { openCaptureBrowser } from "../apps/local-service/src/browser-capture.js";
import { composedFixture } from "../packages/publisher/src/test-fixtures/composition.js";
import { compileProject } from "../packages/publisher/src/compile.js";
import {
  parseStoryProject,
  createArtworkScene,
  sceneSchema,
} from "../packages/story-schema/src/index.js";
const output = resolve(process.argv[2] ?? "/tmp/story-composition-proof");
await mkdir(output, { recursive: true });
const project = composedFixture();
project.metadata.title = "A changing fjord";
project.metadata.description =
  "Synthetic acceptance fixture: original narrative, shared artwork, and measured evidence.";
project.publication.theme = "editorial";
project.presentation!.design!.palette = {
  background: "#fff4e4",
  surface: "#fff8ef",
  text: "#173d55",
  mutedText: "#3e5863",
  accent: "#39789c",
  accentText: "#275e7e",
};
project.chapters[0] = {
  id: "opening",
  type: "prose",
  title: "Following the ice",
  narrative: project.chapters[0]!.narrative,
};
project.contentBindings = project.contentBindings?.map((b) => ({
  ...b,
  blocks: b.blocks.filter((x) => x.kind === "text"),
}));
project.presentation!.sections[0]!.steps[1]!.contentIds = ["evidence-intro"];
project.chapters.push({
  id: "closing",
  type: "prose",
  title: "Keep exploring",
  narrative:
    "This ordinary chapter follows the shared illustration. The author can keep adding chapters.",
});
const canvas = createCanvas(1000, 600),
  ctx = canvas.getContext("2d");
const paint = (retreated: boolean) => {
  ctx.fillStyle = "#f8d8b0";
  ctx.fillRect(0, 0, 1000, 600);
  ctx.fillStyle = "#b6d9e7";
  ctx.beginPath();
  ctx.moveTo(0, 310);
  ctx.lineTo(160, 80);
  ctx.lineTo(300, 230);
  ctx.lineTo(490, 115);
  ctx.lineTo(700, 270);
  ctx.lineTo(870, 125);
  ctx.lineTo(1000, 300);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#295f7e";
  ctx.fillRect(0, 310, 1000, 290);
  ctx.fillStyle = "#dceff3";
  ctx.beginPath();
  ctx.moveTo(0, 190);
  ctx.lineTo(retreated ? 260 : 610, 310);
  ctx.lineTo(retreated ? 240 : 570, 425);
  ctx.lineTo(0, 490);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "#8bbbd0";
  ctx.lineWidth = 3;
  for (let i = 0; i < 15; i++) {
    ctx.beginPath();
    ctx.moveTo(i * 42, 285 + i * 3);
    ctx.lineTo(i * 38, 400 + i * 3);
    ctx.stroke();
  }
  ctx.fillStyle = "#8d785d";
  ctx.beginPath();
  ctx.moveTo(1000, 190);
  ctx.lineTo(790, 440);
  ctx.lineTo(450, 600);
  ctx.lineTo(1000, 600);
  ctx.closePath();
  ctx.fill();
};
paint(false);
const early = await canvas.encode("png");
paint(true);
const late = await canvas.encode("png");
project.sources.push({
  ...project.sources[0]!,
  id: "late",
  path: "assets/late.png",
  label: "Synthetic late state",
});
const scene = createArtworkScene(
  sceneSchema.parse({
    width: 1000,
    height: 600,
    layers: [
      {
        id: "early",
        kind: "image",
        sourceId: "original",
        alt: "Synthetic glacier before retreat",
        keyframes: [
          { at: 0, x: 0, y: 0, scale: 1, opacity: 1, reveal: 1 },
          { at: 1, x: 0, y: 0, scale: 1, opacity: 0, reveal: 1 },
        ],
      },
      {
        id: "late",
        kind: "image",
        sourceId: "late",
        alt: "Synthetic glacier after retreat",
        keyframes: [
          { at: 0, x: 0, y: 0, scale: 1, opacity: 0, reveal: 1 },
          { at: 1, x: 0, y: 0, scale: 1, opacity: 1, reveal: 1 },
        ],
      },
    ],
  }),
  "continuous",
  "Changing glacier",
);
project.artworkScenes.push(scene);
project.presentation!.sections[0]!.sceneId = scene.id;
const manifest = compileProject(parseStoryProject(project));
await mkdir(join(output, "assets"), { recursive: true });
await writeFile(join(output, "assets/swatch.png"), early);
await writeFile(join(output, "assets/late.png"), late);
await writeFile(
  join(output, "assets/values.csv"),
  "year,value\n2020,10\n2024,5\n",
);
await writeFile(join(output, "project.json"), JSON.stringify(project, null, 2));
const origin = "https://composition-proof.test";
const files = new Map<string, Buffer>();
async function collect(dir: string, prefix = "") {
  for (const e of await readdir(dir, { withFileTypes: true })) {
    if (e.isDirectory())
      await collect(join(dir, e.name), `${prefix}/${e.name}`);
    else files.set(`${prefix}/${e.name}`, await readFile(join(dir, e.name)));
  }
}
await collect(resolve("dist/viewer"));
files.set("/index.html", await readFile("dist/viewer/index.html"));
for (const asset of manifest.assets) {
  asset.href = `${origin}/testdata/${asset.id}${asset.kind === "image" ? ".png" : ".csv"}`;
  files.set(
    new URL(asset.href).pathname,
    asset.id === "original"
      ? early
      : asset.id === "late"
        ? late
        : Buffer.from("year,value\n2020,10\n2024,5\n"),
  );
}
files.set("/publication.json", Buffer.from(JSON.stringify(manifest)));
await writeFile(
  join(output, "publication.json"),
  JSON.stringify(manifest, null, 2),
);
const signal = AbortSignal.timeout(90000),
  browser = await openCaptureBrowser(signal),
  cdp = browser.cdp;
try {
  await cdp.send("Page.enable");
  await cdp.send("Network.enable");
  await cdp.send("Network.setCacheDisabled", { cacheDisabled: true });
  cdp.onRequest = (p) => {
    void (async () => {
      const u = new URL(p.request.url),
        bytes = u.origin === origin ? files.get(u.pathname) : undefined;
      if (!bytes) {
        await cdp.send("Fetch.failRequest", {
          requestId: p.requestId,
          errorReason: "BlockedByClient",
        });
        return;
      }
      const types: Record<string, string> = {
        ".html": "text/html",
        ".js": "text/javascript",
        ".css": "text/css",
        ".json": "application/json",
        ".png": "image/png",
        ".csv": "text/csv",
        ".woff2": "font/woff2",
      };
      await cdp.send("Fetch.fulfillRequest", {
        requestId: p.requestId,
        responseCode: 200,
        responseHeaders: [
          {
            name: "Content-Type",
            value: types[extname(u.pathname)] ?? "application/octet-stream",
          },
        ],
        body: bytes.toString("base64"),
      });
    })().catch(() => {});
  };
  await cdp.send("Fetch.enable", {
    patterns: [{ urlPattern: "*", requestStage: "Request" }],
  });
  const evaluate = async (expression: string) => {
    const r = await cdp.send("Runtime.evaluate", {
      expression,
      returnByValue: true,
      awaitPromise: true,
    });
    if (r.exceptionDetails) throw Error(JSON.stringify(r.exceptionDetails));
    return r.result.value;
  };
  const wait = async (expression: string) => {
    for (let i = 0; i < 100; i++) {
      if (await evaluate(expression)) return;
      await new Promise((r) => setTimeout(r, 50));
    }
    throw Error(`Browser condition failed: ${expression}`);
  };
  const capture = async (name: string) => {
    const s = await cdp.send("Page.captureScreenshot", {
      format: "png",
      captureBeyondViewport: false,
    });
    await writeFile(join(output, `${name}.png`), Buffer.from(s.data, "base64"));
  };
  const results = [];
  for (const [name, width, height, reduced] of [
    ["desktop", 1440, 900, false],
    ["phone", 390, 844, false],
    ["reduced", 1440, 900, true],
  ] as const) {
    await cdp.send("Emulation.setDeviceMetricsOverride", {
      width,
      height,
      deviceScaleFactor: 1,
      mobile: false,
    });
    await cdp.send("Emulation.setEmulatedMedia", {
      features: [
        {
          name: "prefers-reduced-motion",
          value: reduced ? "reduce" : "no-preference",
        },
      ],
    });
    await cdp.send("Page.navigate", { url: `${origin}/index.html` });
    await wait('Boolean(document.querySelector(".composition-section"))');
    await wait('Array.from(document.querySelectorAll("svg image")).length>0');
    await evaluate("document.fonts.ready");
    await new Promise((r) => setTimeout(r, 250));
    const mode = await evaluate(
      'document.querySelector(".composition-section").dataset.compositionMode',
    );
    if (mode !== (name === "desktop" ? "motion" : "static"))
      throw Error(`Unexpected ${name} mode ${mode}`);
    const coverage = await evaluate(
      'document.querySelector(".story-composition").textContent',
    );
    for (const phrase of [
      "The glacier retreated.",
      "Here is the evidence.",
      "Recorded values.",
      "This ordinary chapter follows",
    ])
      if (!coverage.includes(phrase)) throw Error(`Missing content: ${phrase}`);
    const overflow = await evaluate(
      "document.documentElement.scrollWidth>window.innerWidth+1",
    );
    if (overflow) throw Error(`Horizontal overflow: ${name}`);
    await evaluate(
      'document.querySelector(".composition-section").scrollIntoView({block:"start"})',
    );
    await new Promise((r) => setTimeout(r, 150));
    await capture(name);
    if (name === "desktop") {
      const before = await evaluate(
        'document.querySelector(".composition-scene g").getAttribute("opacity")',
      );
      await evaluate(
        'document.querySelectorAll("[data-composition-step]")[2].scrollIntoView({block:"center"})',
      );
      await wait(
        'Boolean(document.querySelector(".composition-stage-media .story-chart__line"))',
      );
      await new Promise((r) => setTimeout(r, 150));
      await capture("desktop-evidence");
      const after = await evaluate(
        'document.querySelector(".composition-scene g").getAttribute("opacity")',
      );
      if (before === after) throw Error("Scene did not change with scroll");
      await evaluate(
        'Array.from(document.querySelectorAll("button")).find(b=>b.textContent==="Turn motion off").click()',
      );
      await wait(
        'document.querySelector(".composition-section").dataset.compositionMode==="static"',
      );
    }
    results.push({
      name,
      width,
      height,
      mode,
      contentCoverage: true,
      horizontalOverflow: false,
    });
  }
  // Appearance-only changes must preserve the Atlas navigation and stage.
  const atlas = structuredClone(manifest);
  atlas.publication.theme = "atlas";
  atlas.presentation!.sections = [];
  atlas.presentation!.design!.font = "system";
  atlas.presentation!.design!.density = "compact";
  files.set("/publication.json", Buffer.from(JSON.stringify(atlas)));
  for (const [name, width, height] of [
    ["atlas-desktop", 1440, 900],
    ["atlas-phone", 390, 844],
  ] as const) {
    await cdp.send("Emulation.setDeviceMetricsOverride", {
      width,
      height,
      deviceScaleFactor: 1,
      mobile: false,
    });
    await cdp.send("Emulation.setEmulatedMedia", {
      features: [{ name: "prefers-reduced-motion", value: "no-preference" }],
    });
    await cdp.send("Page.navigate", {
      url: `${origin}/index.html?proof=${name}`,
    });
    await wait('Boolean(document.querySelector(".atlas-navigation"))');
    const font = await evaluate(
      'getComputedStyle(document.querySelector(".atlas-stage .story-copy h2")).fontFamily',
    );
    if (!font.includes("system-ui"))
      throw Error(`Atlas typography ignored: ${font}`);
    await evaluate('document.querySelector(".atlas-page-turns a").click()');
    await wait(
      'document.querySelector(".atlas-stage h2")?.textContent === "Measured retreat"',
    );
    await wait(
      'Boolean(document.querySelector(".atlas-stage .story-chart__line"))',
    );
    const overflow = await evaluate(
      "document.documentElement.scrollWidth>window.innerWidth+1",
    );
    if (overflow) throw Error(`Horizontal overflow: ${name}`);
    await capture(name);
    await evaluate(
      'Array.from(document.querySelectorAll("button")).find(b => b.textContent === "Read all chapters").click()',
    );
    await wait('Boolean(document.querySelector(".atlas--read-all"))');
    const atlasText = await evaluate(
      'document.querySelector(".atlas-stage").textContent',
    );
    for (const phrase of [
      "The glacier retreated.",
      "Here is the evidence.",
      "Recorded values.",
      "This ordinary chapter follows",
    ])
      if (!atlasText.includes(phrase))
        throw Error(`Atlas missing content: ${phrase}`);
    results.push({
      name,
      width,
      height,
      mode: "atlas",
      contentCoverage: true,
      horizontalOverflow: false,
    });
  }
  await writeFile(
    join(output, "results.json"),
    JSON.stringify(results, null, 2),
  );
  console.log(JSON.stringify({ output, results }, null, 2));
} finally {
  await browser.close();
}

if (process.argv.includes("--review")) {
  const { BrowserArtworkReviewRenderer, reviewArtifactStore } =
    await import("../apps/local-service/src/generation/artwork-review-renderer.js");
  const { inspectArtworkContext } =
    await import("../apps/local-service/src/generation/artwork-tools.js");
  const { digestBytes } =
    await import("../apps/local-service/src/generation/candidate.js");
  const authored = parseStoryProject(project),
    data = { project: authored, assets: [], warnings: [] };
  const renderer = new BrowserArtworkReviewRenderer(
    resolve("dist/viewer"),
    async (_candidate, id) => {
      const source = authored.sources.find((s) => s.id === id);
      if (!source || source.kind !== "image")
        throw Error("Unknown fixture image");
      return readFile(join(output, source.path));
    },
    reviewArtifactStore(output),
  );
  const receipt = await renderer.render(
    {
      candidate: { ...data, digest: digestBytes(JSON.stringify(data)) },
      targets: [
        { kind: "section", id: "fjord" },
        { kind: "design", id: "story" },
      ],
      overview: true,
      sourceContext: inspectArtworkContext(authored, [], null),
    },
    AbortSignal.timeout(90000),
  );
  await writeFile(
    join(output, "review-receipt.json"),
    JSON.stringify(receipt, null, 2),
  );
  if (receipt.frames.length !== 2)
    throw Error("Expected one complete four-passage overview per viewport");
  console.log(
    "Actual overview capture includes all composed passages and the ordinary closing chapter.",
  );
}
