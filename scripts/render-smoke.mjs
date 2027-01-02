import { spawn, spawnSync } from "node:child_process";
import { mkdtemp, readFile, rm, stat, writeFile } from "node:fs/promises";
import { existsSync, realpathSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const cli = path.join(root, "dist-cli", "tools", "cli.js");
const browser = chromium.executablePath();
if (!existsSync(browser)) {
  throw new Error(`Installed Playwright Chromium is missing: ${browser}`);
}

console.log("FFmpeg: checking the executable and H.264 encoder.");
const encoderCheck = spawnSync(
  process.platform === "win32" ? "ffmpeg.exe" : "ffmpeg",
  ["-hide_banner", "-encoders"],
  { encoding: "utf8", timeout: 15_000, windowsHide: true },
);
if (encoderCheck.error) throw encoderCheck.error;
if (encoderCheck.status !== 0) {
  throw new Error(`FFmpeg encoder check failed: ${encoderCheck.stderr}`);
}
if (!`${encoderCheck.stdout}\n${encoderCheck.stderr}`.match(/\blibx264\b/)) {
  throw new Error("FFmpeg is missing the required libx264 encoder.");
}
console.log("FFmpeg: libx264 is available.");

const temp = realpathSync(await mkdtemp(path.join(tmpdir(), "linefx-render-smoke-")));
const source = path.join(temp, "render.lfx");
const png = path.join(temp, "render.png");
const mp4 = path.join(temp, "render.mp4");
const env = { ...process.env, LINEFX_CHROME: browser };

function runCli(args) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [cli, ...args], {
      cwd: temp,
      env,
      stdio: ["ignore", "pipe", "pipe"],
      windowsHide: true,
    });
    let stdout = "";
    let stderr = "";
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      child.kill();
    }, 180_000);
    child.stdout.setEncoding("utf8");
    child.stdout.on("data", (chunk) => {
      stdout += chunk;
      process.stdout.write(chunk);
    });
    child.stderr.setEncoding("utf8");
    child.stderr.on("data", (chunk) => {
      stderr += chunk;
      process.stderr.write(chunk);
    });
    child.once("error", (error) => {
      clearTimeout(timer);
      reject(error);
    });
    child.once("close", (status) => {
      clearTimeout(timer);
      if (timedOut) {
        reject(new Error(`CLI render timed out: linefx ${args.join(" ")}`));
      } else if (status !== 0) {
        reject(new Error(`CLI render failed (${status}):\n${stdout}\n${stderr}`));
      } else {
        resolve();
      }
    });
  });
}

try {
  await writeFile(source, [
    "canvas 64 64",
    "duration 300ms",
    "circle mark at center size 24 color coral",
    "animate mark x to 48 over 300ms",
  ].join("\n"));
  await runCli(["export", source, "--format", "png", "--output", png]);
  await runCli(["export", source, "--format", "mp4", "--duration", "300ms", "--output", mp4]);

  const pngBytes = await readFile(png);
  if (pngBytes.subarray(0, 8).toString("hex") !== "89504e470d0a1a0a") {
    throw new Error("PNG render output is not a valid PNG file.");
  }
  const mp4Bytes = await readFile(mp4);
  if (mp4Bytes.length < 16 || mp4Bytes.toString("ascii", 4, 8) !== "ftyp") {
    throw new Error("MP4 render output is not a valid MP4 file.");
  }
  if ((await stat(png)).size === 0 || (await stat(mp4)).size === 0) {
    throw new Error("Render smoke test produced an empty output file.");
  }
  console.log("Render smoke check passed (PNG and MP4).");
} finally {
  await rm(temp, { recursive: true, force: true });
}
