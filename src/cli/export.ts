import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import { spawn, spawnSync } from "node:child_process";
import { pathToFileURL } from "node:url";
import { getLineFXInfo, renderSvg } from "./svg.js";
import { standaloneHtml } from "./standalone.js";

const EXPORT_FRAME_RATE = 30;

export type ExportFormat = "png" | "svg" | "gif" | "webm" | "mp4" | "html";

export function executable(name: string): string | undefined {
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

export function findBrowser(): string | undefined {
  for (const name of ["chrome", "chromium", "google-chrome", "google-chrome-stable", "msedge"]) {
    const found = executable(name);
    if (found) return found;
  }
  return undefined;
}

export function captureHtml(
  javascript: string,
  time: number,
  width: number,
  height: number,
  transparent = false,
): string {
  const background = transparent ? "transparent" : "#101820";
  return `<!doctype html><meta charset="utf-8"><style>*{box-sizing:border-box}html,body{margin:0;width:${width}px;height:${height}px;overflow:hidden;background:${background}}canvas{display:block;width:${width}px;height:${height}px}</style><canvas></canvas><script type="module">${javascript}
const canvas=document.querySelector("canvas");
await renderLineFX.loadFonts();
renderLineFX(canvas,${time});
</script>`;
}

export function exportFrameCount(durationMilliseconds: number): number {
  return Math.max(1, Math.ceil(durationMilliseconds * EXPORT_FRAME_RATE / 1000));
}

export function exportFrameTime(frameIndex: number): number {
  return frameIndex * 1000 / EXPORT_FRAME_RATE;
}

function spawnAsync(command: string, args: string[]): Promise<{ status: number | null; stdout: string; stderr: string }> {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { stdio: ["ignore", "pipe", "pipe"] });
    let stdout = "";
    let stderr = "";
    child.stdout?.setEncoding("utf8");
    child.stdout?.on("data", (chunk) => { stdout += chunk; });
    child.stderr?.setEncoding("utf8");
    child.stderr?.on("data", (chunk) => { stderr += chunk; });
    child.on("error", reject);
    child.on("close", (status) => resolve({ status, stdout, stderr }));
  });
}

async function runChrome(
  browser: string,
  html: string,
  output: string,
  width: number,
  height: number,
  transparent = false,
): Promise<void> {
  const alphaBackground = transparent ? ["--default-background-color=00000000"] : [];
  const result = await spawnAsync(browser, [
    "--headless", "--disable-gpu", "--hide-scrollbars", "--no-sandbox",
    ...alphaBackground,
    `--screenshot=${output}`, `--window-size=${width},${height}`, pathToFileURL(html).href,
  ]);
  if (result.status !== 0 || !existsSync(output)) {
    throw new Error(`Chrome capture failed${result.stderr ? `: ${result.stderr.trim()}` : "."}`);
  }
}

async function runFfmpeg(ffmpeg: string, args: string[]): Promise<void> {
  const result = await spawnAsync(ffmpeg, args);
  if (result.status !== 0) {
    throw new Error(`ffmpeg failed${result.stderr ? `: ${result.stderr.trim()}` : "."}`);
  }
}

export async function captureFramesParallel<T>(
  count: number,
  capture: (index: number) => Promise<T>,
  concurrency = 4,
): Promise<T[]> {
  let next = 0;
  const results = new Array<T>(count);
  const worker = async (): Promise<void> => {
    while (next < count) {
      const index = next;
      next += 1;
      results[index] = await capture(index);
    }
  };
  await Promise.all(Array.from({ length: Math.min(concurrency, count) }, () => worker()));
  return results;
}

export async function probeFfmpegEncoders(ffmpeg: string): Promise<{ vp9: boolean; x264: boolean }> {
  const result = await spawnAsync(ffmpeg, ["-hide_banner", "-encoders"]);
  if (result.status !== 0) {
    throw new Error(`Unable to probe ffmpeg encoders${result.stderr ? `: ${result.stderr.trim()}` : "."}`);
  }
  const output = `${result.stdout}\n${result.stderr}`;
  return {
    vp9: /\blibvpx-vp9\b/.test(output),
    x264: /\blibx264\b/.test(output),
  };
}

export async function checkExportTools(format: ExportFormat): Promise<{ ok: boolean; lines: string[] }> {
  const chrome = findBrowser();
  const ffmpeg = executable("ffmpeg");
  const lines = [
    `Chrome/Chromium/Edge: ${chrome ?? "not found"}`,
    `ffmpeg: ${ffmpeg ?? "not found"}`,
  ];
  let vp9 = false;
  let x264 = false;
  if (ffmpeg) {
    try {
      ({ vp9, x264 } = await probeFfmpegEncoders(ffmpeg));
      lines.push(`ffmpeg libvpx-vp9 encoder: ${vp9 ? "available" : "missing"}`);
      lines.push(`ffmpeg libx264 encoder: ${x264 ? "available" : "missing"}`);
    } catch (error) {
      lines.push(`ffmpeg encoder probe error: ${error instanceof Error ? error.message : String(error)}`);
      lines.push("ffmpeg libvpx-vp9 encoder: unavailable");
      lines.push("ffmpeg libx264 encoder: unavailable");
    }
  } else {
    lines.push("ffmpeg libvpx-vp9 encoder: unavailable (ffmpeg not found)");
    lines.push("ffmpeg libx264 encoder: unavailable (ffmpeg not found)");
  }
  const requiredChrome = ["png", "gif", "webm", "mp4"].includes(format);
  const requiredFfmpeg = ["gif", "webm", "mp4"].includes(format);
  const ok = (!requiredChrome || Boolean(chrome)) &&
    (!requiredFfmpeg || Boolean(ffmpeg)) &&
    (format !== "webm" || vp9) &&
    (format !== "mp4" || x264);
  return { ok, lines };
}

export async function exportLineFX(
  javascript: string,
  format: ExportFormat,
  output: string,
  title: string,
  time = 0,
  transparent = false,
  durationOverride?: number,
): Promise<void> {
  if (transparent && format !== "png" && format !== "webm") {
    throw new Error("Transparent export is supported only for PNG and WebM.");
  }
  if (durationOverride !== undefined &&
      (!Number.isFinite(durationOverride) || durationOverride <= 0)) {
    throw new Error("Export duration must be a positive finite number of milliseconds.");
  }
  if (durationOverride !== undefined && !["gif", "webm", "mp4"].includes(format)) {
    throw new Error("An export duration is only supported for animated GIF, WebM, or MP4 output.");
  }
  await mkdir(path.dirname(output), { recursive: true });
  if (format === "html") {
    await writeFile(output, standaloneHtml(title, javascript), "utf8");
    return;
  }
  if (format === "svg") {
    await writeFile(output, renderSvg(javascript, time), "utf8");
    return;
  }
  const info = getLineFXInfo(javascript);
  if (["gif", "webm", "mp4"].includes(format) &&
      !Number.isFinite(info.duration) && durationOverride === undefined) {
    throw new Error("This program loops forever. Pass --duration <time> to export a finite clip.");
  }
  const browser = findBrowser();
  if (!browser) {
    throw new Error("PNG/GIF/WebM/MP4 export requires a system Chrome/Chromium/Edge executable.");
  }
  const temp = await mkdtemp(path.join(process.cwd(), ".tmp-linefx-export-"));
  try {
    if (format === "png") {
      const html = path.join(temp, "capture.html");
      await writeFile(html, captureHtml(javascript, time, info.width, info.height, transparent), "utf8");
      await runChrome(browser, html, output, info.width, info.height, transparent);
      return;
    }

    const ffmpeg = executable("ffmpeg");
    if (!ffmpeg) {
      throw new Error("GIF/WebM/MP4 export requires a system ffmpeg executable.");
    }
    const duration = durationOverride ?? info.duration;
    const frameCount = exportFrameCount(duration);
    if (format === "webm" || format === "mp4") {
      const encoders = await probeFfmpegEncoders(ffmpeg);
      if (format === "webm" && !encoders.vp9) {
        throw new Error("WebM export requires ffmpeg with the libvpx-vp9 encoder. Reinstall ffmpeg with libvpx-vp9 support.");
      }
      if (format === "mp4" && !encoders.x264) {
        throw new Error("MP4 export requires ffmpeg with the libx264 encoder. Reinstall ffmpeg with libx264 support.");
      }
    }
    await captureFramesParallel(frameCount, async (index) => {
      const html = path.join(temp, `capture-${index}.html`);
      const frame = path.join(temp, `frame-${String(index).padStart(6, "0")}.png`);
      await writeFile(html, captureHtml(javascript, exportFrameTime(index), info.width, info.height, transparent), "utf8");
      await runChrome(browser, html, frame, info.width, info.height, transparent);
    });
    const input = path.join(temp, "frame-%06d.png");
    if (format === "gif") {
      await runFfmpeg(ffmpeg, ["-y", "-framerate", String(EXPORT_FRAME_RATE), "-i", input,
        "-vf", `fps=${EXPORT_FRAME_RATE},split[s0][s1];[s0]palettegen=stats_mode=diff[p];[s1][p]paletteuse=dither=bayer:bayer_scale=5`,
        "-loop", "0", output]);
    } else if (format === "webm") {
      await runFfmpeg(ffmpeg, ["-y", "-framerate", String(EXPORT_FRAME_RATE), "-i", input,
        "-c:v", "libvpx-vp9", "-b:v", "0", "-crf", "30",
        "-pix_fmt", transparent ? "yuva420p" : "yuv420p",
        ...(transparent ? ["-auto-alt-ref", "0", "-metadata:s:v:0", "alpha_mode=1"] : []),
        "-an", output]);
    } else {
      await runFfmpeg(ffmpeg, ["-y", "-framerate", String(EXPORT_FRAME_RATE), "-i", input,
        "-c:v", "libx264", "-preset", "medium", "-crf", "23", "-pix_fmt", "yuv420p",
        "-movflags", "+faststart", "-an", output]);
    }
  } finally {
    await rm(temp, { recursive: true, force: true });
  }
}

export const exportMotif = exportLineFX;
