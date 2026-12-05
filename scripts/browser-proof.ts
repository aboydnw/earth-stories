import { type spawn } from "node:child_process";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
export class CdpClient {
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

export async function openCdp(url: string) {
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

export async function waitForDebugger(
  chrome: ReturnType<typeof spawn>,
  profileDirectory: string,
) {
  return new Promise<string>((resolve, reject) => {
    let stderr = "";
    let settled = false;
    const complete = (url: string) => {
      if (settled) return;
      settled = true;
      clearInterval(profileProbe);
      clearTimeout(timeout);
      resolve(url);
    };
    const fail = (cause: Error) => {
      if (settled) return;
      settled = true;
      clearInterval(profileProbe);
      clearTimeout(timeout);
      reject(cause);
    };
    const profileProbe = setInterval(() => {
      void readFile(join(profileDirectory, "DevToolsActivePort"), "utf8")
        .then((contents) => {
          const [port, path] = contents.trim().split(/\r?\n/);
          if (port && path) complete(`ws://127.0.0.1:${port}${path}`);
        })
        .catch(() => undefined);
    }, 50);
    const timeout = setTimeout(
      () => fail(new Error(`Chrome debugging endpoint timed out: ${stderr}`)),
      20_000,
    );
    chrome.stderr?.setEncoding("utf8");
    chrome.stderr?.on("data", (chunk: string) => {
      stderr += chunk;
      const match = stderr.match(/DevTools listening on (ws:\/\/[^\s]+)/);
      if (!match) return;
      complete(match[1]!);
    });
    chrome.once("exit", (code) => {
      fail(new Error(`Chrome exited before startup (${code}): ${stderr}`));
    });
  });
}
