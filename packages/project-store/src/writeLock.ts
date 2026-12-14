import { lstat, open, readFile, stat, unlink } from "node:fs/promises";

const STALE_LOCK_MS = 2 * 60 * 1000;

export async function acquireWriteLock(
  lockPath: string,
  {
    recoverDeadOwner = false,
    busyMessage,
    invalidMessage,
  }: {
    recoverDeadOwner?: boolean;
    busyMessage: string;
    invalidMessage: string;
  },
): Promise<import("node:fs/promises").FileHandle> {
  try {
    const lock = await open(lockPath, "wx", 0o600);
    await lock.writeFile(
      `${JSON.stringify({ pid: process.pid, created: new Date().toISOString() })}\n`,
      "utf8",
    );
    await lock.sync();
    return lock;
  } catch (cause) {
    if (!(cause instanceof Error && "code" in cause && cause.code === "EEXIST"))
      throw cause;
    if (recoverDeadOwner) {
      const info = await lstat(lockPath);
      if (!info.isFile() || info.isSymbolicLink())
        throw new Error(invalidMessage);
      let dead = false;
      let knownOwner = false;
      try {
        const owner = JSON.parse(await readFile(lockPath, "utf8"));
        if (Number.isInteger(owner.pid) && owner.pid > 0) {
          knownOwner = true;
          try {
            process.kill(owner.pid, 0);
          } catch (error) {
            dead = (error as NodeJS.ErrnoException).code === "ESRCH";
          }
        }
      } catch {
        /* A partial lock is not safe to reclaim immediately. */
      }
      const staleUnknownOwner =
        !knownOwner && Date.now() - info.mtimeMs > STALE_LOCK_MS;
      if (!dead && !staleUnknownOwner) throw new Error(busyMessage);
      await unlink(lockPath);
      return acquireWriteLock(lockPath, {
        recoverDeadOwner: true,
        busyMessage,
        invalidMessage,
      });
    }
    const info = await stat(lockPath).catch(() => null);
    if (!info || Date.now() - info.mtimeMs <= STALE_LOCK_MS) {
      throw new Error(busyMessage);
    }
    await unlink(lockPath);
    const lock = await open(lockPath, "wx", 0o600);
    await lock.writeFile(
      `${JSON.stringify({ pid: process.pid, created: new Date().toISOString(), recovered: true })}\n`,
      "utf8",
    );
    await lock.sync();
    return lock;
  }
}
