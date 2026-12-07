import { authorizedFetch, validateRemoteUrl } from "@earth-stories/publisher";
import { openCaptureBrowser } from "../browser-capture.js";
export async function readReferenceBody(
  response: Response,
  limit: number,
  signal: AbortSignal,
): Promise<Buffer> {
  if (Number(response.headers.get("content-length")) > limit) {
    await response.body?.cancel();
    throw new Error("Reference resource too large");
  }
  const reader = response.body?.getReader();
  if (!reader) throw new Error("Empty reference resource");
  const chunks: Uint8Array[] = [];
  let bytes = 0;
  const abort = () => {
    void reader.cancel().catch(() => {});
  };
  signal.addEventListener("abort", abort, { once: true });
  try {
    while (true) {
      signal.throwIfAborted();
      const r = await reader.read();
      signal.throwIfAborted();
      if (r.done) break;
      bytes += r.value.length;
      if (bytes > limit) throw new Error("Reference resource too large");
      chunks.push(r.value);
    }
    return Buffer.concat(chunks);
  } finally {
    signal.removeEventListener("abort", abort);
    await reader.cancel().catch(() => {});
    reader.releaseLock();
  }
}
/** Browser networking is denied by a dead proxy. Only bounded, DNS-pinned service fetches supply resources. */
export async function captureReferencePage(
  url: string,
  html: string,
  callerSignal: AbortSignal,
): Promise<{ image: string; partial: boolean }> {
  if (validateRemoteUrl(url).protocol !== "https:")
    throw new Error("References require HTTPS.");
  const lifetime = new AbortController();
  const signal = AbortSignal.any([
    callerSignal,
    lifetime.signal,
    AbortSignal.timeout(15000),
  ]);
  signal.throwIfAborted();
  const browser = await openCaptureBrowser(signal);
  try {
    const cdp = browser.cdp;
    await cdp.send("Page.enable");
    await cdp.send("Emulation.setScriptExecutionDisabled", { value: true });
    await cdp.send("Emulation.setDeviceMetricsOverride", {
      width: 1200,
      height: 800,
      deviceScaleFactor: 1,
      mobile: false,
    });
    await cdp.send("Browser.setDownloadBehavior", { behavior: "deny" });
    let documentSent = false,
      requests = 0,
      bytes = 0,
      partial = false;
    const pending = new Set<Promise<void>>();
    let resources = Promise.resolve();
    cdp.onRequest = (params) => {
      const work = (async () => {
        try {
          signal.throwIfAborted();
          let body: Buffer, type: string;
          if (
            !documentSent &&
            params.resourceType === "Document" &&
            params.request.url === url
          ) {
            documentSent = true;
            body = Buffer.from(html);
            type = "text/html; charset=utf-8";
          } else {
            if (
              !["Stylesheet", "Image", "Font"].includes(params.resourceType) ||
              ++requests > 40
            )
              throw new Error("Resource not allowed");
            // Serialize reads so simultaneous resources cannot overspend the shared byte budget.
            const previous = resources;
            let release!: () => void;
            resources = new Promise<void>((resolve) => {
              release = resolve;
            });
            await previous;
            try {
              signal.throwIfAborted();
              if (bytes >= 10 * 1024 * 1024)
                throw new Error("Resource budget exceeded");
              const response = await authorizedFetch(
                params.request.url,
                { signal },
                { httpsOnly: true, maxRedirects: 3 },
              );
              if (!response.ok) {
                await response.body?.cancel();
                throw new Error("Resource unavailable");
              }
              const allowance = Math.min(
                2 * 1024 * 1024,
                10 * 1024 * 1024 - bytes,
              );
              // Failed or oversized reads still consume their reservation.
              bytes += allowance;
              body = await readReferenceBody(response, allowance, signal);
              bytes -= allowance - body.length;
              type =
                response.headers.get("content-type") ??
                "application/octet-stream";
              if (
                params.resourceType === "Stylesheet" &&
                !type.startsWith("text/css")
              )
                throw new Error("Invalid stylesheet");
              if (params.resourceType === "Image" && !type.startsWith("image/"))
                throw new Error("Invalid image");
            } finally {
              release();
            }
          }
          await cdp.send("Fetch.fulfillRequest", {
            requestId: params.requestId,
            responseCode: 200,
            responseHeaders: [
              { name: "Content-Type", value: type },
              {
                name: "Content-Security-Policy",
                value:
                  "script-src 'none'; object-src 'none'; frame-src 'none'; base-uri 'none'; form-action 'none'",
              },
              { name: "Cache-Control", value: "no-store" },
            ],
            body: body.toString("base64"),
          });
        } catch {
          partial = true;
          await cdp
            .send("Fetch.failRequest", {
              requestId: params.requestId,
              errorReason: "BlockedByClient",
            })
            .catch(() => {});
        }
      })();
      pending.add(work);
      void work.finally(() => pending.delete(work));
    };
    await cdp.send("Fetch.enable", {
      patterns: [{ urlPattern: "*", requestStage: "Request" }],
    });
    await cdp.send("Page.navigate", { url });
    // Wait for document/resources with a bounded settle period; animation/scripts are intentionally disabled.
    for (let i = 0; i < 40; i++) {
      signal.throwIfAborted();
      await new Promise((r) => setTimeout(r, 100));
      if (documentSent && !pending.size && i > 5) break;
    }
    signal.throwIfAborted();
    if (!documentSent) throw new Error("Reference page not loaded");
    if (pending.size) partial = true;
    const result = await cdp.send("Page.captureScreenshot", {
      format: "png",
      captureBeyondViewport: false,
    });
    if (typeof result.data !== "string" || result.data.length > 8 * 1024 * 1024)
      throw new Error("Reference capture too large");
    return { image: result.data, partial };
  } finally {
    lifetime.abort();
    await browser.close();
  }
}
