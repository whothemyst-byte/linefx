import { spawn, spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { chromium } from "@playwright/test";

const browserAvailable = (() => {
  try {
    return existsSync(chromium.executablePath());
  } catch {
    return false;
  }
})();
const previewTest = browserAvailable ? it : it.skip;
const previewName = browserAvailable
  ? "loads the page and includes the SSE reload script"
  : "loads the page and includes the SSE reload script (skipped: Playwright Chromium unavailable)";

describe("browser dev preview", () => {
  previewTest(previewName, async () => {
    const buildCommand = process.env.npm_execpath ? process.execPath : "npm";
    const buildArgs = process.env.npm_execpath
      ? [process.env.npm_execpath, "run", "build:cli", "--silent"]
      : ["run", "build:cli", "--silent"];
    const build = spawnSync(buildCommand, buildArgs, {
      cwd: process.cwd(),
      encoding: "utf8",
      shell: false,
    });
    expect(build.status, build.stderr).toBe(0);
    const directory = mkdtempSync(path.join(process.cwd(), ".tmp-linefx-dev-"));
    const source = path.join(directory, "preview.lfx");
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
      const browser = await chromium.launch({ headless: true });
      try {
        const page = await browser.newPage();
        await page.goto(url, { waitUntil: "domcontentloaded", timeout: 15000 });
        const content = await page.content();
        expect(content).toContain("<canvas");
        expect(content).toContain('new EventSource("/__linefx_reload")');
        expect(content).toContain("source.onmessage");
      } finally {
        await browser.close();
      }
    } finally {
      child.kill("SIGTERM");
      rmSync(directory, { recursive: true, force: true });
    }
  }, 60000);
});
