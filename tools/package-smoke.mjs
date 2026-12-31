import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";

const npm = process.platform === "win32" ? "npm.cmd" : "npm";
const npx = process.platform === "win32" ? "npx.cmd" : "npx";
const root = process.cwd();
const temp = mkdtempSync(path.join(tmpdir(), "linefx-package-smoke-"));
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

  const help = run(npx, ["--no-install", "linefx", "--help"], install);
  if (!help.includes("Usage:") || !help.includes("linefx new")) {
    throw new Error(`linefx --help output was unexpected:\n${help}`);
  }
  const legacyCommand = run(npx, ["--no-install", "motif", "--help"], install);
  if (!legacyCommand.includes("linefx new")) {
    throw new Error(`legacy motif command alias was unexpected:\n${legacyCommand}`);
  }

  const created = run(npx, ["--no-install", "linefx", "new", "hello.lfx"], install);
  if (!created.includes("Created")) {
    throw new Error(`linefx new output was unexpected:\n${created}`);
  }
  const source = readFileSync(path.join(install, "hello.lfx"), "utf8");
  if (!source.includes("canvas 640 640")) {
    throw new Error("linefx new did not create a starter LineFX source.");
  }

  const checked = run(npx, ["--no-install", "linefx", "check", "hello.lfx"], install);
  if (!checked.includes("OK hello.lfx")) {
    throw new Error(`linefx check output was unexpected:\n${checked}`);
  }

  const built = run(npx, ["--no-install", "linefx", "build", "hello.lfx"], install);
  if (!built.includes("Built")) {
    throw new Error(`linefx build output was unexpected:\n${built}`);
  }
  const html = readFileSync(path.join(install, "hello.html"), "utf8");
  if (!html.includes("function renderLineFX") || !html.includes("function renderMotif")) {
    throw new Error("linefx build did not create standalone HTML with both renderer names.");
  }

  writeFileSync(path.join(install, "legacy.motif"), source);
  const legacy = run(npx, ["--no-install", "linefx", "check", "legacy.motif"], install);
  if (!legacy.includes("LINEFX-W001") || !legacy.includes("OK legacy.motif")) {
    throw new Error(`legacy .motif file wasn't accepted with a warning:\n${legacy}`);
  }
  console.log("Package smoke check passed.");
} finally {
  rmSync(temp, { recursive: true, force: true });
}
