import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";

const npm = process.platform === "win32" ? "npm.cmd" : "npm";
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
    shell: false,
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

const npmCommand = process.env.npm_execpath
  ? process.execPath
  : npm;
const npmArgs = process.env.npm_execpath
  ? [process.env.npm_execpath]
  : [];
const runNpm = (args, cwd = root) => run(npmCommand, [...npmArgs, ...args], cwd);

try {
  const packOutput = runNpm(["pack", root, "--json"], packed);
  const jsonStart = packOutput.indexOf("[");
  const jsonEnd = packOutput.lastIndexOf("]");
  if (jsonStart < 0 || jsonEnd < jsonStart) {
    throw new Error(`npm pack did not return JSON:\n${packOutput}`);
  }
  const packedJson = JSON.parse(packOutput.slice(jsonStart, jsonEnd + 1));
  const internalReports = [
    "AUDIT.md",
    "BENCHMARKS.md",
    "DEMO-VIDEO-SCRIPT.md",
    "LAUNCH-POSTS.md",
    "MOTIF-DEPRECATION-DRAFT.md",
    "NAME-CHECK.md",
    "PHASE-1-PROPOSALS.md",
    "PHASE-5-AUDIT.md",
    "PUBLIC-QUALITY-EVIDENCE.md",
    "RELEASE-PLAN.md",
    "RELEASE-CHECKLIST.md",
    "RENAME-PLAN.md",
    "SECRET-SCAN.md",
  ];
  const packedFiles = packedJson[0].files.map(({ path: file }) => file);
  const includedInternalReports = packedFiles.filter((file) =>
    file.startsWith("RELEASE-NOTES/") ||
    internalReports.some((report) => file === report || file.endsWith(`/${report}`)));
  if (includedInternalReports.length) {
    throw new Error(`Internal reports were included in the npm package: ${includedInternalReports.join(", ")}`);
  }
  const tarball = path.join(packed, packedJson[0].filename);

  runNpm(["init", "-y"], install);
  runNpm(["install", tarball], install);

  const linefxCli = path.join(install, "node_modules", "linefx", "dist-cli", "tools", "cli.js");
  const help = run(process.execPath, [linefxCli, "--help"], install);
  if (!help.includes("Usage:") || !help.includes("linefx new")) {
    throw new Error(`linefx --help output was unexpected:\n${help}`);
  }
  const legacyCommand = run(process.execPath, [linefxCli, "--help"], install);
  if (!legacyCommand.includes("linefx new")) {
    throw new Error(`legacy motif command alias was unexpected:\n${legacyCommand}`);
  }
  const installedPackage = JSON.parse(readFileSync(
    path.join(install, "node_modules", "linefx", "package.json"), "utf8",
  ));
  if (installedPackage.bin?.motif !== "dist-cli/tools/cli.js") {
    throw new Error("legacy motif CLI bin alias was not packed.");
  }

  const created = run(process.execPath, [linefxCli, "new", "hello.lfx"], install);
  if (!created.includes("Created")) {
    throw new Error(`linefx new output was unexpected:\n${created}`);
  }
  const source = readFileSync(path.join(install, "hello.lfx"), "utf8");
  if (!source.includes("canvas 640 640")) {
    throw new Error("linefx new did not create a starter LineFX source.");
  }

  const checked = run(process.execPath, [linefxCli, "check", "hello.lfx"], install);
  if (!checked.includes("OK hello.lfx")) {
    throw new Error(`linefx check output was unexpected:\n${checked}`);
  }

  const built = run(process.execPath, [linefxCli, "build", "hello.lfx"], install);
  if (!built.includes("Built")) {
    throw new Error(`linefx build output was unexpected:\n${built}`);
  }
  const html = readFileSync(path.join(install, "hello.html"), "utf8");
  if (!html.includes("function renderLineFX") || !html.includes("function renderMotif")) {
    throw new Error("linefx build did not create standalone HTML with both renderer names.");
  }

  writeFileSync(path.join(install, "legacy.motif"), source);
  const legacy = run(process.execPath, [linefxCli, "check", "legacy.motif"], install);
  if (!legacy.includes("LINEFX-W001") || !legacy.includes("OK legacy.motif")) {
    throw new Error(`legacy .motif file wasn't accepted with a warning:\n${legacy}`);
  }
  console.log("Package smoke check passed.");
} finally {
  rmSync(temp, { recursive: true, force: true });
}
