import { spawn, spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

function findBrowser(): string | undefined {
  const names = process.platform === "win32"
    ? ["chrome.exe", "chromium.exe"]
    : ["google-chrome", "google-chrome-stable", "chromium", "chromium-browser"];
  const command = process.platform === "win32" ? "where.exe" : "which";
  for (const name of names) {
    const found = spawnSync(command, [name], { encoding: "utf8" });
    if (found.status === 0) {
      const first = found.stdout.split(/\r?\n/).find((line) => line.trim());
      if (first) return first.trim();
    }
  }
  if (process.platform === "win32") {
    const roots = [process.env.PROGRAMFILES, process.env["PROGRAMFILES(X86)"], process.env.LOCALAPPDATA]
      .filter((value): value is string => Boolean(value));
    for (const root of roots) for (const name of ["chrome.exe", "chromium.exe"]) {
      const candidate = path.join(root, name === "chrome.exe"
        ? "Google\\Chrome\\Application\\chrome.exe"
        : "Chromium\\Application\\chromium.exe");
      if (existsSync(candidate)) return candidate;
    }
  }
  return undefined;
}

const browser = findBrowser();
const previewTest = browser ? it : it.skip;
const previewName = browser
  ? "loads the page and includes the SSE reload script"
  : "loads the page and includes the SSE reload script (skipped: system Chrome/Chromium unavailable)";

describe("browser dev preview", () => {
  previewTest(previewName, async () => {
    const build = spawnSync("npm", ["run", "build:cli", "--silent"], {
      cwd: process.cwd(),
      encoding: "utf8",
      shell: true,
    });
    expect(build.status, build.stderr).toBe(0);
    const directory = mkdtempSync(path.join(process.cwd(), ".tmp-motif-dev-"));
    const source = path.join(directory, "preview.motif");
    writeFileSync(source, "canvas 100 100\ncircle mark at center size 20");
    const port = 31000 + Math.floor(Math.random() * 1000);
    const child = spawn(process.execPath, [
      "dist-cli/tools/cli.js", "dev", source, `--port=${port}`,
    ], { cwd: process.cwd(), stdio: ["ignore", "pipe", "pipe"] });
    try {
      const url = `http://127.0.0.1:${port}/`;
      let page = "";
      for (let attempt = 0; attempt < 50; attempt++) {
        try {
          page = await (await fetch(url)).text();
          if (page.includes("<canvas")) break;
        } catch {
          await new Promise((resolve) => setTimeout(resolve, 100));
        }
      }
      expect(page).toContain("<canvas");
      const dump = spawnSync(browser!, [
        "--headless=new", "--disable-gpu", "--no-sandbox", "--dump-dom", url,
      ], { encoding: "utf8", timeout: 15000 });
      expect(dump.status, dump.stderr).toBe(0);
      expect(dump.stdout).toContain("<canvas");
      expect(dump.stdout).toContain('new EventSource("/__motif_reload")');
      expect(dump.stdout).toContain("source.onmessage");
    } finally {
      child.kill("SIGTERM");
      rmSync(directory, { recursive: true, force: true });
    }
  }, 30000);
});
