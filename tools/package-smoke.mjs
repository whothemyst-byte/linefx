import { mkdirSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";

const npm = process.platform === "win32" ? "npm.cmd" : "npm";
const npx = process.platform === "win32" ? "npx.cmd" : "npx";
const root = process.cwd();
const temp = mkdtempSync(path.join(tmpdir(), "motif-package-smoke-"));
const packed = path.join(temp, "packed");
const install = path.join(temp, "install");
mkdirSync(packed, { recursive: true });
mkdirSync(install, { recursive: true });

const run = (command, args, cwd = root) => {
  const result = spawnSync(command, args, {
    cwd,
    encoding: "utf8",
    shell: process.platform === "win32",
  });
  if (result.status !== 0) {
    throw new Error([
      `${command} ${args.join(" ")} failed (${result.status})`,
      result.stdout,
      result.stderr,
      result.error?.message,
    ].filter(Boolean).join("\n"));
  }
  return `${result.stdout}${result.stderr}`;
};

try {
  const packOutput = run(npm, ["pack", root, "--json"], packed);
  const jsonStart = packOutput.indexOf("[");
  const jsonEnd = packOutput.lastIndexOf("]");
  if (jsonStart < 0 || jsonEnd < jsonStart) {
    throw new Error(`npm pack did not return JSON:\n${packOutput}`);
  }
  const packedJson = JSON.parse(packOutput.slice(jsonStart, jsonEnd + 1));
  const tarball = path.join(packed, packedJson[0].filename);

  run(npm, ["init", "-y"], install);
  run(npm, ["install", tarball], install);

  const help = run(npx, ["motif", "--help"], install);
  if (!help.includes("Usage:") || !help.includes("motif new")) {
    throw new Error(`motif --help output was unexpected:\n${help}`);
  }

  const created = run(npx, ["motif", "new", "hello.motif"], install);
  if (!created.includes("Created")) {
    throw new Error(`motif new output was unexpected:\n${created}`);
  }
  const source = readFileSync(path.join(install, "hello.motif"), "utf8");
  if (!source.includes("canvas 640 640")) {
    throw new Error("motif new did not create a starter Motif source.");
  }

  const checked = run(npx, ["motif", "check", "hello.motif"], install);
  if (!checked.includes("OK hello.motif")) {
    throw new Error(`motif check output was unexpected:\n${checked}`);
  }

  const built = run(npx, ["motif", "build", "hello.motif"], install);
  if (!built.includes("Built")) {
    throw new Error(`motif build output was unexpected:\n${built}`);
  }
  const html = readFileSync(path.join(install, "hello.html"), "utf8");
  if (!html.includes("function renderMotif")) {
    throw new Error("motif build did not create standalone HTML.");
  }
  console.log("Package smoke check passed.");
} finally {
  rmSync(temp, { recursive: true, force: true });
}
