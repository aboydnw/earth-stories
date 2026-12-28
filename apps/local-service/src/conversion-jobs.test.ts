import { mkdir, mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { ProjectStore } from "@earth-stories/project-store";
import type { ConversionRuntime } from "./conversion-runtime.js";
import { ConversionJobs } from "./conversion-jobs.js";

describe("ConversionJobs", () => {
  it("resolves project-owned paths and ignores caller output paths", async () => {
    const root = await mkdtemp(join(tmpdir(), "earth-stories-jobs-"));
    const store = new ProjectStore(root);
    await store.initialize();
    const project = await store.create({ title: "Conversions" });
    const assets = join(store.projectPath(project.id), "assets");
    await mkdir(assets, { recursive: true });
    await writeFile(join(assets, "places.geojson"), "{}");
    let received: unknown;
    const runtime = {
      execute: async (request: unknown) => {
        received = request;
      },
    } as unknown as ConversionRuntime;
    const jobs = new ConversionJobs(store, runtime);

    const job = await jobs.create(project.id, {
      operation: "prepare",
      capability: "vector",
      assetPath: "assets/places.geojson",
      options: { target: "pmtiles", outputPath: "/tmp/escape" },
    });
    await new Promise((resolveWait) => setTimeout(resolveWait, 0));

    expect(received).toMatchObject({
      input: { path: join(assets, "places.geojson") },
      options: { outputPath: join(assets, "prepared/places.pmtiles") },
    });
    expect(jobs.get(job.id)?.status).toBe("succeeded");
  });

  it("reports active work, refuses new jobs, and requests cancellation", async () => {
    const root = await mkdtemp(join(tmpdir(), "earth-stories-jobs-"));
    const store = new ProjectStore(root);
    await store.initialize();
    const project = await store.create({ title: "Conversions" });
    const assets = join(store.projectPath(project.id), "assets");
    await mkdir(assets, { recursive: true });
    await writeFile(join(assets, "places.geojson"), "{}");
    let release!: () => void;
    let cancellationRequested = false;
    const runtime = {
      execute: async (
        _request: unknown,
        _onEvent: unknown,
        signal?: AbortSignal,
      ) => {
        await new Promise<void>((resolve) => {
          release = resolve;
          signal?.addEventListener(
            "abort",
            () => {
              cancellationRequested = true;
            },
            { once: true },
          );
        });
      },
    } as unknown as ConversionRuntime;
    const jobs = new ConversionJobs(store, runtime);

    await jobs.create(project.id, {
      operation: "prepare",
      capability: "vector",
      assetPath: "assets/places.geojson",
    });
    await new Promise((resolveWait) => setTimeout(resolveWait, 0));
    expect(jobs.activity()).toBe(1);

    jobs.refuseNewJobs();
    jobs.cancelRunning();
    expect(cancellationRequested).toBe(true);
    await expect(
      jobs.create(project.id, {
        operation: "prepare",
        capability: "vector",
        assetPath: "assets/places.geojson",
      }),
    ).rejects.toThrow(/shutting down/i);

    release();
    await jobs.whenIdle();
    expect(jobs.activity()).toBe(0);
  });

  it("does not enqueue a request whose validation overlaps refusal", async () => {
    let finishRead!: () => void;
    const store = {
      read: async () => new Promise<void>((resolve) => (finishRead = resolve)),
    } as unknown as ProjectStore;
    const jobs = new ConversionJobs(store, {} as ConversionRuntime);

    const creating = jobs.create("story-1", {
      operation: "prepare",
      capability: "vector",
      assetPath: "assets/places.geojson",
    });
    await new Promise((resolveWait) => setTimeout(resolveWait, 0));
    jobs.refuseNewJobs();
    finishRead();

    await expect(creating).rejects.toThrow(/shutting down/i);
    expect(jobs.activity()).toBe(0);
  });

  it("does not enqueue a request whose file stat overlaps refusal", async () => {
    const root = await mkdtemp(join(tmpdir(), "earth-stories-jobs-"));
    const store = new ProjectStore(root);
    await store.initialize();
    const project = await store.create({ title: "Conversions" });
    const asset = join(store.projectPath(project.id), "assets/places.geojson");
    await mkdir(join(store.projectPath(project.id), "assets"), {
      recursive: true,
    });
    await writeFile(asset, "{}");
    let enterStat!: () => void;
    const statEntered = new Promise<void>((resolve) => (enterStat = resolve));
    let releaseStat!: () => void;
    const statReleased = new Promise<void>(
      (resolve) => (releaseStat = resolve),
    );
    const jobs = new ConversionJobs(store, {} as ConversionRuntime, {
      stat: async (path) => {
        if (path === asset) {
          enterStat();
          await statReleased;
        }
        return import("node:fs/promises").then((fileSystem) =>
          fileSystem.stat(path),
        );
      },
    });

    const creating = jobs.create(project.id, {
      operation: "prepare",
      capability: "vector",
      assetPath: "assets/places.geojson",
    });
    await Promise.race([
      statEntered,
      new Promise((_, reject) =>
        setTimeout(() => reject(new Error("injected stat was not used")), 100),
      ),
    ]);
    jobs.refuseNewJobs();
    releaseStat();

    await expect(creating).rejects.toThrow(/shutting down/i);
    expect(jobs.activity()).toBe(0);
  });

  it("acknowledges, cancels, and retries provisioning on the existing job id", async () => {
    const root = await mkdtemp(join(tmpdir(), "earth-stories-jobs-"));
    const store = new ProjectStore(root);
    await store.initialize();
    const project = await store.create({ title: "Conversions" });
    const asset = join(store.projectPath(project.id), "assets/places.geojson");
    await mkdir(join(store.projectPath(project.id), "assets"), {
      recursive: true,
    });
    await writeFile(asset, "{}");
    let attempt = 0;
    let approve: (() => void) | undefined;
    const acknowledged: string[] = [];
    const runtime = {
      acknowledgeProvisioning: (requestId: string) => {
        acknowledged.push(requestId);
        approve?.();
        return Boolean(approve);
      },
      execute: async (
        request: { requestId: string; capability: "vector" },
        onEvent: (event: unknown) => void,
        signal?: AbortSignal,
      ) => {
        attempt += 1;
        onEvent({
          protocol: "earth-stories/conversion/v1",
          requestId: request.requestId,
          type: "provisioning-disclosure",
          capability: "vector",
          capabilityName: "Vector preparation",
          versions: ["GDAL >=3.10,<4"],
          estimatedBytes: 430_000_000,
          estimateKind: "estimated-apparent-installed-footprint",
          destination: "/tools/vector",
          credits: [{ name: "Pixi", license: "BSD-3-Clause" }],
        });
        await new Promise<void>((resolve, reject) => {
          approve = resolve;
          signal?.addEventListener(
            "abort",
            () => reject(new DOMException("Aborted", "AbortError")),
            { once: true },
          );
        });
        approve = undefined;
        if (attempt === 1) throw new Error("install failed");
      },
    } as unknown as ConversionRuntime;
    const jobs = new ConversionJobs(store, runtime);
    const created = await jobs.create(project.id, {
      operation: "prepare",
      capability: "vector",
      assetPath: "assets/places.geojson",
    });
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(jobs.get(created.id)?.status).toBe("awaiting-approval");
    expect(jobs.acknowledge(created.id)).toBe(true);
    await jobs.whenIdle();
    expect(jobs.get(created.id)?.status).toBe("failed");

    const retried = jobs.retry(created.id);
    expect(retried?.id).toBe(created.id);
    expect(retried?.status).toBe("queued");
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(retried?.events).toHaveLength(1);
    expect(retried?.events[0]).toMatchObject({
      type: "provisioning-disclosure",
    });
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(jobs.acknowledge(created.id)).toBe(true);
    await jobs.whenIdle();
    expect(jobs.get(created.id)?.status).toBe("succeeded");
    expect(acknowledged).toEqual([created.id, created.id]);
  });

  it("cancels an author-waiting provisioning job", async () => {
    const root = await mkdtemp(join(tmpdir(), "earth-stories-jobs-"));
    const store = new ProjectStore(root);
    await store.initialize();
    const project = await store.create({ title: "Conversions" });
    const asset = join(store.projectPath(project.id), "assets/places.geojson");
    await mkdir(join(store.projectPath(project.id), "assets"), {
      recursive: true,
    });
    await writeFile(asset, "{}");
    const runtime = {
      execute: async (
        request: { requestId: string },
        onEvent: (event: unknown) => void,
        signal?: AbortSignal,
      ) => {
        onEvent({
          protocol: "earth-stories/conversion/v1",
          requestId: request.requestId,
          type: "provisioning-disclosure",
          capability: "vector",
          capabilityName: "Vector preparation",
          versions: ["GDAL >=3.10,<4"],
          estimatedBytes: 430_000_000,
          estimateKind: "estimated-apparent-installed-footprint",
          destination: "/tools/vector",
          credits: [{ name: "Pixi", license: "BSD-3-Clause" }],
        });
        await new Promise<void>((_resolve, reject) =>
          signal?.addEventListener(
            "abort",
            () => reject(new DOMException("Aborted", "AbortError")),
            { once: true },
          ),
        );
      },
    } as unknown as ConversionRuntime;
    const jobs = new ConversionJobs(store, runtime);
    const created = await jobs.create(project.id, {
      operation: "prepare",
      capability: "vector",
      assetPath: "assets/places.geojson",
    });
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(jobs.cancel(created.id)).toBe(true);
    expect(jobs.get(created.id)?.status).toBe("cancelled");
    await jobs.whenIdle();
    expect(jobs.get(created.id)?.status).toBe("cancelled");
  });

  it("keeps cancellation terminal when a runtime emits late events and resolves", async () => {
    const root = await mkdtemp(join(tmpdir(), "earth-stories-jobs-"));
    const store = new ProjectStore(root);
    await store.initialize();
    const project = await store.create({ title: "Conversions" });
    const asset = join(store.projectPath(project.id), "assets/places.geojson");
    await mkdir(join(store.projectPath(project.id), "assets"), {
      recursive: true,
    });
    await writeFile(asset, "{}");
    let finish!: () => void;
    const runtime = {
      execute: async (
        request: { requestId: string },
        onEvent: (event: unknown) => void,
      ) =>
        new Promise<void>((resolve) => {
          finish = () => {
            onEvent({
              protocol: "earth-stories/conversion/v1",
              requestId: request.requestId,
              type: "progress",
              stage: "conversion",
              completed: 1,
              total: 1,
              unit: "items",
              message: "late progress",
            });
            onEvent({
              protocol: "earth-stories/conversion/v1",
              requestId: request.requestId,
              type: "result",
              output: { path: asset, mediaType: null, sizeBytes: 2 },
            });
            resolve();
          };
        }),
    } as unknown as ConversionRuntime;
    const jobs = new ConversionJobs(store, runtime);
    const created = await jobs.create(project.id, {
      operation: "prepare",
      capability: "vector",
      assetPath: "assets/places.geojson",
    });
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(jobs.cancel(created.id)).toBe(true);
    finish();
    await jobs.whenIdle();

    expect(jobs.get(created.id)?.status).toBe("cancelled");
    expect(jobs.get(created.id)?.events).toEqual([]);
  });
});

it.each(["success", "failure"])(
  "serializes conversions and skips cancelled jobs after %s",
  async (outcome) => {
    const root = await mkdtemp(join(tmpdir(), "earth-stories-serial-jobs-"));
    const store = new ProjectStore(root);
    await store.initialize();
    const project = await store.create({ title: "Batch" });
    const assets = join(store.projectPath(project.id), "assets");
    await mkdir(assets, { recursive: true });
    await writeFile(join(assets, "places.geojson"), "{}");
    let release!: () => void;
    const started: string[] = [];
    const runtime = {
      execute: async (request: { requestId: string }) => {
        started.push(request.requestId);
        if (started.length === 1) {
          await new Promise<void>((resolve) => {
            release = resolve;
          });
          if (outcome === "failure") throw new Error("First conversion failed");
        }
      },
    } as unknown as ConversionRuntime;
    const jobs = new ConversionJobs(store, runtime);
    const input = {
      operation: "prepare",
      capability: "vector",
      assetPath: "assets/places.geojson",
      options: { target: "pmtiles" },
    };
    const first = await jobs.create(project.id, input);
    const cancelled = await jobs.create(project.id, input);
    const last = await jobs.create(project.id, input);
    expect(started).toEqual([first.id]);
    expect(last.status).toBe("queued");
    expect(jobs.cancel(cancelled.id)).toBe(true);
    release();
    await jobs.whenIdle();
    expect(first.status).toBe(outcome === "failure" ? "failed" : "succeeded");
    expect(started).toEqual([first.id, last.id]);
    expect(cancelled.status).toBe("cancelled");
    expect(last.status).toBe("succeeded");
  },
);

it.each([false, true])(
  "releases the worker slot during approval and reacquires it behind running work (cancel: %s)",
  async (cancel) => {
    const root = await mkdtemp(join(tmpdir(), "earth-stories-approval-queue-"));
    const store = new ProjectStore(root);
    await store.initialize();
    const project = await store.create({ title: "Approval queue" });
    await mkdir(join(store.projectPath(project.id), "assets"), {
      recursive: true,
    });
    await writeFile(
      join(store.projectPath(project.id), "assets/places.geojson"),
      "{}",
    );
    let approve!: () => void;
    let finishSecond!: () => void;
    const ran: string[] = [];
    let calls = 0;
    const runtime = {
      acknowledgeProvisioning: () => {
        approve();
        return true;
      },
      execute: async (
        _request: unknown,
        emit: (event: any) => void,
        _signal: AbortSignal,
        wait: (approval: Promise<void>) => Promise<void>,
      ) => {
        if (++calls === 1) {
          emit({ type: "provisioning-disclosure" });
          await wait(
            new Promise<void>((resolve) => {
              approve = resolve;
            }),
          );
          ran.push("first");
        } else {
          ran.push("second-start");
          await new Promise<void>((resolve) => {
            finishSecond = resolve;
          });
          ran.push("second-end");
        }
      },
    } as unknown as ConversionRuntime;
    const jobs = new ConversionJobs(store, runtime);
    const input = {
      operation: "inspect",
      capability: "vector",
      assetPath: "assets/places.geojson",
    };
    const first = await jobs.create(project.id, input);
    await vi.waitFor(() =>
      expect(jobs.get(first.id)?.status).toBe("awaiting-approval"),
    );
    const second = await jobs.create(project.id, input);
    await vi.waitFor(() => expect(ran).toEqual(["second-start"]));
    expect(jobs.acknowledge(first.id)).toBe(true);
    await vi.waitFor(() => expect(jobs.get(first.id)?.status).toBe("queued"));
    expect(jobs.get(second.id)?.status).toBe("running");
    if (cancel) expect(jobs.cancel(first.id)).toBe(true);
    finishSecond();
    await jobs.whenIdle();
    expect(ran).toEqual(
      cancel
        ? ["second-start", "second-end"]
        : ["second-start", "second-end", "first"],
    );
    expect(jobs.get(first.id)?.status).toBe(cancel ? "cancelled" : "succeeded");
  },
);
