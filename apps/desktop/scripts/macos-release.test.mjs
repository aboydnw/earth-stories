import { execFile } from "node:child_process";
import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { describe, expect, it, vi } from "vitest";
import {
  checkMacSigningEnvironment,
  inspectMacSignature,
  verifyMacBundle,
  packageMac,
  resolveMacTarget,
  verifyMacTarget,
} from "./macos-release.mjs";

const env = {
  CSC_LINK: "private-certificate-value",
  CSC_KEY_PASSWORD: "private-certificate-password",
  APPLE_ID: "private-apple-account",
  APPLE_APP_SPECIFIC_PASSWORD: "private-notary-password",
  APPLE_TEAM_ID: "A1B2C3D4E5",
};
const signature = [
  "Identifier=org.earthstories.desktop",
  "CodeDirectory v=20500 size=123 flags=0x10000(runtime) hashes=1+7 location=embedded",
  "Authority=Developer ID Application: Example (A1B2C3D4E5)",
  "Authority=Developer ID Certification Authority",
  "TeamIdentifier=A1B2C3D4E5",
  `CDHash=${"a".repeat(40)}`,
].join("\n");
const bundle = {
  appPath: "/private/build/mac-arm64/earth-stories.app",
  architecture: "arm64",
  teamId: env.APPLE_TEAM_ID,
};
function commandRunner() {
  return vi.fn(async (command, args) => ({
    stdout: command.endsWith("lipo")
      ? args[1].includes("mac-arm64")
        ? "arm64\n"
        : "x86_64\n"
      : "",
    stderr:
      command.endsWith("codesign") && args[0] === "--display" ? signature : "",
  }));
}

describe("macOS signing preflight", () => {
  it("requires every configured signing input without exposing their values", () => {
    expect(checkMacSigningEnvironment(env, "darwin")).toEqual([]);
    for (const name of Object.keys(env)) {
      const failures = checkMacSigningEnvironment(
        { ...env, [name]: " " },
        "darwin",
      );
      expect(failures).toContain(`Missing ${name}`);
      for (const secret of Object.values(env))
        expect(failures.join()).not.toContain(secret);
    }
  });
  it("rejects non-macOS hosts, malformed teams and disabled discovery", () => {
    expect(
      checkMacSigningEnvironment(
        { ...env, APPLE_TEAM_ID: "bad", CSC_IDENTITY_AUTO_DISCOVERY: "false" },
        "linux",
      ),
    ).toHaveLength(3);
  });
});

describe("macOS bundle trust verification", () => {
  it.each([
    ["arm64", "mac-arm64"],
    ["x64", "mac"],
  ])(
    "verifies only the requested %s bundle and limits the evidence claim",
    async (architecture, directory) => {
      const run = commandRunner();
      const result = await verifyMacTarget({
        artifactRoot: "/private/build",
        architecture,
        teamId: env.APPLE_TEAM_ID,
        run,
      });
      expect(result.releaseReady).toBe(false);
      expect(result.scope).toBe("unpacked-macos-application-bundles");
      expect(result.bundles).toHaveLength(1);
      expect(result.bundles[0]).toMatchObject({
        architecture,
        stapledTicket: "passed",
      });
      expect(result.notChecked).toContain("installer-and-archive-payloads");
      expect(JSON.stringify(result)).not.toContain("/private");
      expect(
        run.mock.calls.map(([command, args]) => [command, args[0]]),
      ).toEqual([
        ["/usr/bin/codesign", "--verify"],
        ["/usr/bin/codesign", "--display"],
        ["/usr/bin/lipo", "-archs"],
        ["/usr/sbin/spctl", "--assess"],
        ["/usr/bin/xcrun", "stapler"],
      ]);
      expect(run.mock.calls[0][1]).toContain("--strict");
      expect(run.mock.calls[0][1]).toContain("--deep");
      expect(run.mock.calls[0][1].at(-1)).toBe(
        `/private/build/${directory}/earth-stories.app`,
      );
      expect(run.mock.calls[4][1][1]).toBe("validate");
    },
  );
  it.each([
    [
      "wrong app",
      signature.replace("org.earthstories.desktop", "org.other.app"),
    ],
    [
      "wrong team",
      signature.replace(
        "TeamIdentifier=A1B2C3D4E5",
        "TeamIdentifier=Z9Y8X7W6V5",
      ),
    ],
    ["ad-hoc", signature.replace(/^Authority=.*$/gm, "")],
    [
      "development certificate",
      signature.replace("Developer ID Application:", "Apple Development:"),
    ],
    ["no hardened runtime", signature.replace("0x10000(runtime)", "0x0(none)")],
    ["missing hash", signature.replace(/^CDHash=.*$/m, "")],
  ])("rejects %s signatures", (_label, output) => {
    expect(() => inspectMacSignature(output, env.APPLE_TEAM_ID)).toThrow();
  });
  it.each([0, 1, 2, 3, 4])(
    "stops when Apple command %i fails",
    async (index) => {
      const success = commandRunner();
      let call = 0;
      const run = vi.fn(async (...args) => {
        if (call++ === index) throw new Error("private-tool-error");
        return success(...args);
      });
      await expect(verifyMacBundle({ ...bundle, run })).rejects.toThrow(
        "failed for earth-stories.app (arm64)",
      );
      expect(run).toHaveBeenCalledTimes(index + 1);
    },
  );
  it("rejects an architecture mismatch before assessing trust", async () => {
    const success = commandRunner();
    const run = vi.fn(async (command, args, options) =>
      command.endsWith("lipo")
        ? { stdout: "x86_64\n", stderr: "" }
        : success(command, args, options),
    );
    await expect(verifyMacBundle({ ...bundle, run })).rejects.toThrow(
      "Unexpected executable architecture",
    );
    expect(run).toHaveBeenCalledTimes(3);
  });
  it("fails if the required bundle is missing rather than falling back to the other architecture", async () => {
    const run = vi.fn(async () => {
      throw new Error("missing x64");
    });
    await expect(
      verifyMacTarget({
        artifactRoot: "/private/build",
        architecture: "x64",
        teamId: env.APPLE_TEAM_ID,
        run,
      }),
    ).rejects.toThrow("failed for earth-stories.app (x64)");
    expect(run).toHaveBeenCalledTimes(1);
    expect(run.mock.calls[0][1].at(-1)).toBe(
      "/private/build/mac/earth-stories.app",
    );
  });
});

describe("macOS trust evidence invalidation", () => {
  it.each(["preflight", "verify", "reset", "package", "package-signed"])(
    "removes an old report before %s, including invalid inputs",
    async (mode) => {
      const root = await mkdtemp(join(tmpdir(), "earth-macos-evidence-"));
      const output = join(
        root,
        "build/artifacts/evidence/macos-trust-evidence.v1.json",
      );
      try {
        await mkdir(join(root, "build/artifacts/evidence"), {
          recursive: true,
        });
        await writeFile(output, '{"bundles":[{"signature":"passed"}]}');
        const execution = promisify(execFile)(
          process.execPath,
          [
            fileURLToPath(new URL("./macos-release.mjs", import.meta.url)),
            mode,
          ],
          { cwd: root, env: { PATH: process.env.PATH } },
        );
        if (mode === "reset") await execution;
        else await expect(execution).rejects.toThrow();
        await expect(readFile(output)).rejects.toMatchObject({
          code: "ENOENT",
        });
      } finally {
        await rm(root, { recursive: true, force: true });
      }
    },
  );
});

describe("macOS packaging targets", () => {
  it.each([
    ["arm64", "osx-arm64", true],
    ["x64", "osx-64", true],
    ["arm64", "osx-arm64", false],
    ["x64", "osx-64", false],
  ])(
    "uses %s and raster %s for staging and Electron (signed: %s)",
    (arch, raster, signed) => {
      const run = vi.fn();
      packageMac({ target: resolveMacTarget(arch), signed, env, run });
      const buildEnv = { ...env, EARTH_STORIES_RASTER_PLATFORM: raster };
      expect(run.mock.calls).toEqual([
        ["yarn", ["package:prepare"], { env: buildEnv, stdio: "inherit" }],
        [
          "electron-builder",
          [
            "--config",
            "electron-builder.yml",
            "--mac",
            `--${arch}`,
            ...(signed ? ["-c.forceCodeSigning=true"] : []),
          ],
          {
            env: signed
              ? buildEnv
              : { ...buildEnv, CSC_IDENTITY_AUTO_DISCOVERY: "false" },
            stdio: "inherit",
          },
        ],
      ]);
    },
  );
  it("rejects unsupported CPUs and a mismatched raster override", () => {
    expect(() => resolveMacTarget("universal")).toThrow(
      "Unsupported macOS architecture",
    );
    expect(() => resolveMacTarget("arm64", "osx-64")).toThrow(
      "must be osx-arm64",
    );
    expect(resolveMacTarget("x64", "osx-64").directory).toBe("mac");
  });
  it("keeps both workspace entry points and matches their output to isolated CI jobs", async () => {
    const packageJson = JSON.parse(
      await readFile(new URL("../package.json", import.meta.url), "utf8"),
    );
    expect(packageJson.scripts["package:mac"]).toBe(
      "node scripts/macos-release.mjs package",
    );
    expect(packageJson.scripts["package:mac:signed"]).toBe(
      "node scripts/macos-release.mjs package-signed",
    );
    const config = await readFile(
      new URL("../electron-builder.yml", import.meta.url),
      "utf8",
    );
    const workflow = await readFile(
      new URL(
        "../../../.github/workflows/desktop-artifacts.yml",
        import.meta.url,
      ),
      "utf8",
    );
    expect(config).toMatch(/mac:\n  executableName: earth-stories\n/);
    expect(workflow).toContain(
      "runner: macos-15\n            arch: arm64\n            app-directory: mac-arm64",
    );
    expect(workflow).toContain(
      "runner: macos-15-intel\n            arch: x64\n            app-directory: mac",
    );
    expect(workflow).toContain(
      "build/artifacts/$APP_DIRECTORY/earth-stories.app/Contents/Resources",
    );
    expect(workflow).toContain("matrix.arch && format('-{0}', matrix.arch)");
  });
});
