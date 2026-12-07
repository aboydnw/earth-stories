import { spawn, type ChildProcess } from "node:child_process";
import { access, mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
export class PageConnection {
  private next = 0;
  private pending = new Map<
    number,
    {
      resolve: (value: any) => void;
      reject: (error: Error) => void;
      timer: ReturnType<typeof setTimeout>;
    }
  >();
  onRequest: (params: any) => void = () => {};
  constructor(readonly socket: WebSocket) {
    socket.addEventListener("message", (e) => {
      if (String(e.data).length > 32 * 1024 * 1024) {
        this.close();
        return;
      }
      let m;
      try {
        m = JSON.parse(String(e.data));
      } catch {
        this.close();
        return;
      }
      if (m.id) {
        const p = this.pending.get(m.id);
        if (p) {
          clearTimeout(p.timer);
          this.pending.delete(m.id);
          if (m.error) p.reject(new Error("Capture browser command failed"));
          else p.resolve(m.result);
        }
      } else if (m.method === "Fetch.requestPaused") this.onRequest(m.params);
    });
    socket.addEventListener("close", () => this.close());
  }
  send(method: string, params: Record<string, unknown> = {}): Promise<any> {
    const id = ++this.next;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(id);
        reject(new Error("Capture browser timed out"));
      }, 5000);
      this.pending.set(id, { resolve, reject, timer });
      try {
        this.socket.send(JSON.stringify({ id, method, params }));
      } catch {
        clearTimeout(timer);
        this.pending.delete(id);
        reject(new Error("Capture browser closed"));
      }
    });
  }
  close() {
    for (const p of this.pending.values()) {
      clearTimeout(p.timer);
      p.reject(new Error("Capture browser closed"));
    }
    this.pending.clear();
    if (this.socket.readyState < 2) this.socket.close();
  }
}
export function chromeExecutable() {
  return (
    process.env.CHROME_PATH ??
    (process.platform === "darwin"
      ? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
      : "/usr/bin/google-chrome")
  );
}
export async function openCaptureBrowser(signal: AbortSignal) {
  signal.throwIfAborted();
  const executable = chromeExecutable();
  await access(executable);
  const profile = await mkdtemp(join(tmpdir(), "earth-capture-"));
  let child: ChildProcess | undefined, client: PageConnection | undefined;
  const stop = () => {
    client?.close();
    child?.kill("SIGTERM");
  };
  signal.addEventListener("abort", stop, { once: true });
  const close = async () => {
    signal.removeEventListener("abort", stop);
    stop();
    if (child && child.exitCode === null)
      await new Promise<void>((resolve) => {
        const timer = setTimeout(() => {
          child?.kill("SIGKILL");
          resolve();
        }, 1000);
        child!.once("exit", () => {
          clearTimeout(timer);
          resolve();
        });
      });
    await rm(profile, {
      recursive: true,
      force: true,
      maxRetries: 3,
      retryDelay: 100,
    });
  };
  try {
    child = spawn(
      executable,
      [
        "--headless=new",
        "--disable-dev-shm-usage",
        "--disable-background-networking",
        "--disable-component-update",
        "--disable-extensions",
        "--disable-sync",
        "--no-first-run",
        "--no-default-browser-check",
        "--remote-debugging-port=0",
        "--proxy-server=http://127.0.0.1:9",
        "--proxy-bypass-list=<-loopback>",
        "--host-resolver-rules=MAP * ~NOTFOUND",
        `--user-data-dir=${profile}`,
        "about:blank",
      ],
      { stdio: "ignore" },
    );
    let startError = false;
    child.on("error", () => {
      startError = true;
    });
    let port = "";
    while (!port) {
      signal.throwIfAborted();
      if (startError || child.exitCode !== null || child.signalCode !== null)
        throw new Error("Reference browser unavailable");
      try {
        port = (
          await readFile(join(profile, "DevToolsActivePort"), "utf8")
        ).split("\n")[0]!;
      } catch {
        await new Promise((r) => setTimeout(r, 50));
      }
    }
    const page = (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, {
      method: "PUT",
      signal,
    }).then((r) => r.json())) as { webSocketDebuggerUrl: string };
    const socket = new WebSocket(page.webSocketDebuggerUrl);
    await new Promise<void>((resolve, reject) => {
      socket.addEventListener("open", () => resolve(), { once: true });
      socket.addEventListener(
        "error",
        () => reject(new Error("Reference browser unavailable")),
        { once: true },
      );
      const abort = () => {
        socket.close();
        reject(new Error("Reference capture cancelled"));
      };
      signal.addEventListener("abort", abort, { once: true });
      socket.addEventListener(
        "open",
        () => signal.removeEventListener("abort", abort),
        { once: true },
      );
      if (signal.aborted) abort();
    });
    client = new PageConnection(socket);
    return { cdp: client, close };
  } catch (error) {
    await close();
    throw error;
  }
}
