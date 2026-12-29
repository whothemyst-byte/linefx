import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { pathToFileURL } from "node:url";
import { getMotifInfo, renderSvg } from "./svg.js";
import { standaloneHtml } from "./standalone.js";

export type ExportFormat = "png" | "svg" | "gif" | "webm" | "mp4" | "html";

function executable(name: string): string | undefined {
  const names = process.platform === "win32"
    ? [`${name}.exe`, name]
    : [name];
  const command = process.platform === "win32" ? "where.exe" : "which";
  for (const candidate of names) {
    const found = spawnSync(command, [candidate], { encoding: "utf8" });
    if (found.status === 0) {
      const first = found.stdout.split(/\r?\n/).find((line) => line.trim());
      if (first) return first.trim();
    }
  }
  if (process.platform === "win32") {
    const roots = [process.env.PROGRAMFILES, process.env["PROGRAMFILES(X86)"], process.env.LOCALAPPDATA]
      .filter((value): value is string => Boolean(value));
    const known = name === "ffmpeg" ? ["ffmpeg.exe"] : ["chrome.exe", "chromium.exe", "msedge.exe"];
    for (const root of roots) for (const file of known) {
      const candidate = name === "ffmpeg"
        ? path.join(root, "ffmpeg", "bin", file)
        : path.join(root, name === "chrome" ? "Google\\Chrome\\Application" : name === "chromium" ? "Chromium\\Application" : "Microsoft\\Edge\\Application", file);
      if (existsSync(candidate)) return candidate;
    }
  }
  return undefined;
}

function findBrowser(): string | undefined {
  for (const name of ["chrome", "chromium", "google-chrome", "google-chrome-stable", "msedge"]) {
    const found = executable(name);
    if (found) return found;
  }
  return undefined;
}

function captureHtml(javascript: string, time: number, width: number, height: number): string {
  return `<!doctype html><meta charset="utf-8"><style>*{box-sizing:border-box}html,body{margin:0;width:${width}px;height:${height}px;overflow:hidden;background:#101820}canvas{display:block;width:${width}px;height:${height}px}</style><canvas></canvas><script>${javascript}
const canvas=document.querySelector("canvas");
renderMotif(canvas,${time});
</script>`;
}

function runChrome(browser: string, html: string, output: string, width: number, height: number): void {
  const result = spawnSync(browser, [
    "--headless", "--disable-gpu", "--hide-scrollbars", "--no-sandbox",
    `--screenshot=${output}`, `--window-size=${width},${height}`, pathToFileURL(html).href,
  ], { encoding: "utf8" });
  if (result.status !== 0 || !existsSync(output)) {
    throw new Error(`Chrome capture failed${result.stderr ? `: ${result.stderr.trim()}` : "."}`);
  }
}

function runFfmpeg(ffmpeg: string, args: string[]): void {
  const result = spawnSync(ffmpeg, args, { encoding: "utf8" });
  if (result.status !== 0) {
    throw new Error(`ffmpeg failed${result.stderr ? `: ${result.stderr.trim()}` : "."}`);
  }
}

export async function exportMotif(
  javascript: string,
  format: ExportFormat,
  output: string,
  title: string,
): Promise<void> {
  await mkdir(path.dirname(output), { recursive: true });
  if (format === "html") {
    await writeFile(output, standaloneHtml(title, javascript), "utf8");
    return;
  }
  if (format === "svg") {
    await writeFile(output, renderSvg(javascript, 0), "utf8");
    return;
  }
  const browser = findBrowser();
  if (!browser) {
    throw new Error("PNG/GIF/WebM/MP4 export requires a system Chrome/Chromium/Edge executable.");
  }
  const info = getMotifInfo(javascript);
  const temp = await mkdtemp(path.join(process.cwd(), ".tmp-motif-export-"));
  try {
    if (format === "png") {
      const html = path.join(temp, "capture.html");
      await writeFile(html, captureHtml(javascript, 0, info.width, info.height), "utf8");
      runChrome(browser, html, output, info.width, info.height);
      return;
    }
    const ffmpeg = executable("ffmpeg");
    if (!ffmpeg) {
      throw new Error("GIF/WebM/MP4 export requires a system ffmpeg executable.");
    }
    const frameCount = Math.max(1, Math.ceil(info.duration * 30));
    for (let index = 0; index < frameCount; index += 1) {
      const html = path.join(temp, `capture-${index}.html`);
      const frame = path.join(temp, `frame-${String(index).padStart(6, "0")}.png`);
      await writeFile(html, captureHtml(javascript, index / 30, info.width, info.height), "utf8");
      runChrome(browser, html, frame, info.width, info.height);
    }
    const input = path.join(temp, "frame-%06d.png");
    if (format === "gif") {
      runFfmpeg(ffmpeg, ["-y", "-framerate", "30", "-i", input,
        "-vf", "fps=30,split[s0][s1];[s0]palettegen=stats_mode=diff[p];[s1][p]paletteuse=dither=bayer:bayer_scale=5",
        "-loop", "0", output]);
    } else if (format === "webm") {
      runFfmpeg(ffmpeg, ["-y", "-framerate", "30", "-i", input,
        "-c:v", "libvpx-vp9", "-b:v", "0", "-crf", "30", "-pix_fmt", "yuva420p", "-an", output]);
    } else {
      runFfmpeg(ffmpeg, ["-y", "-framerate", "30", "-i", input,
        "-c:v", "libx264", "-preset", "medium", "-crf", "23", "-pix_fmt", "yuv420p",
        "-movflags", "+faststart", "-an", output]);
    }
  } finally {
    await rm(temp, { recursive: true, force: true });
  }
}
