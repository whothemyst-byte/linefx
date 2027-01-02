import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { existsSync, realpathSync } from "node:fs";
import path from "node:path";
import { spawn, spawnSync } from "node:child_process";
import { createServer } from "node:http";
import os from "node:os";
import { pathToFileURL } from "node:url";
import { getLineFXInfo, renderSvg } from "./svg.js";
import { standaloneHtml } from "./standalone.js";
import type { MediaTimeline } from "../compiler-core/timeline.js";

const EXPORT_FRAME_RATE = 30;

export type ExportFormat = "png" | "svg" | "gif" | "webm" | "mp4" | "html";

export interface TimelineExportOptions {
  timeline: MediaTimeline;
  projectRoot: string;
}

interface TimelineInputs {
  args: string[];
  filters: string[];
  videoCount: number;
  audioIndices: number[];
  audioLabels: string[];
}

function ffmpegSeconds(milliseconds: number): string {
  return (milliseconds / 1000).toFixed(6).replace(/\.?0+$/, "");
}

function projectMediaPath(projectRoot: string, mediaPath: string): string {
  const root = realpathSync(projectRoot);
  const resolved = path.resolve(root, ...mediaPath.split("/"));
  const relative = path.relative(root, resolved);
  if (relative.startsWith("..") || path.isAbsolute(relative)) {
    throw new Error(`Media path "${mediaPath}" escapes the project root.`);
  }
  const realPath = realpathSync(resolved);
  const realRelative = path.relative(root, realPath);
  if (realRelative.startsWith("..") || path.isAbsolute(realRelative)) {
    throw new Error(`Media file "${mediaPath}" resolves outside the project root.`);
  }
  return realPath;
}

function buildTimelineInputs(
  timeline: MediaTimeline,
  projectRoot: string,
  width: number,
  height: number,
  clipAudioSources?: ReadonlySet<string>,
): TimelineInputs {
  const args: string[] = [];
  const filters: string[] = [];
  let inputIndex = 0;
  let videoCount = 0;
  const audioLabels: string[] = [];
  const clipAudioLabels: string[] = [];
  const hasVideoSource = timeline.scenes.some((scene) => scene.clips.length > 0);
  for (const [sceneIndex, scene] of timeline.scenes.entries()) {
    if (!scene.clips.length) {
      if (!hasVideoSource) continue;
      args.push("-f", "lavfi", "-i",
        `color=c=black:s=${width}x${height}:r=${EXPORT_FRAME_RATE}:d=${ffmpegSeconds(scene.duration)}`);
      filters.push(`[${inputIndex}:v]trim=duration=${ffmpegSeconds(scene.duration)},setpts=PTS-STARTPTS,fps=${EXPORT_FRAME_RATE},scale=${width}:${height},settb=1/${EXPORT_FRAME_RATE},format=yuv420p[scene${sceneIndex}]`);
      inputIndex += 1;
      videoCount += 1;
      continue;
    }

    const clipLabels: string[] = [];
    let clipOffset = 0;
    for (const [clipIndex, clip] of scene.clips.entries()) {
      args.push("-i", projectMediaPath(projectRoot, clip.source));
      const label = `clip${sceneIndex}_${clipIndex}`;
      const duration = clip.trimEnd - clip.trimStart;
      filters.push(`[${inputIndex}:v]trim=start=${ffmpegSeconds(clip.trimStart)}:end=${ffmpegSeconds(clip.trimEnd)},setpts=PTS-STARTPTS,scale=${width}:${height}:force_original_aspect_ratio=increase,crop=${width}:${height},fps=${EXPORT_FRAME_RATE},setsar=1,settb=1/${EXPORT_FRAME_RATE},trim=duration=${ffmpegSeconds(duration)},setpts=PTS-STARTPTS[${label}]`);
      clipLabels.push(`[${label}]`);
      const audibleDuration = Math.min(duration, Math.max(0, scene.duration - clipOffset));
      if (!clip.muted && audibleDuration > 0 &&
          (clipAudioSources === undefined || clipAudioSources.has(clip.source))) {
        const audioLabel = `clipaudio${sceneIndex}_${clipIndex}`;
        filters.push(`[${inputIndex}:a]atrim=start=${ffmpegSeconds(clip.trimStart)}:end=${ffmpegSeconds(clip.trimStart + audibleDuration)},asetpts=PTS-STARTPTS,volume=${clip.volume},adelay=delays=${Math.round(scene.start + clipOffset)}:all=1,apad=pad_dur=${ffmpegSeconds(timeline.duration)},atrim=duration=${ffmpegSeconds(timeline.duration)}[${audioLabel}]`);
        clipAudioLabels.push(`[${audioLabel}]`);
      }
      clipOffset += duration;
      inputIndex += 1;
    }
    const raw = `sceneraw${sceneIndex}`;
    filters.push(`${clipLabels.join("")}concat=n=${clipLabels.length}:v=1:a=0[${raw}]`);
    filters.push(`[${raw}]tpad=stop_mode=clone:stop_duration=${ffmpegSeconds(scene.duration)},trim=duration=${ffmpegSeconds(scene.duration)},setpts=PTS-STARTPTS,fps=${EXPORT_FRAME_RATE},settb=1/${EXPORT_FRAME_RATE},format=yuv420p[scene${sceneIndex}]`);
    videoCount += 1;
  }

  const audioIndices: number[] = [];
  const audioDelays: number[] = [];
  for (const track of timeline.audio) {
    args.push("-i", projectMediaPath(projectRoot, track.source));
    audioIndices.push(inputIndex);
    audioDelays.push(Math.round(track.at));
    inputIndex += 1;
  }

  if (videoCount > 0) {
    if (timeline.scenes.length > 0) {
      let current = "scene0";
      for (let index = 1; index < timeline.scenes.length; index += 1) {
        const next = `scene${index}`;
        const previousScene = timeline.scenes[index - 1]!;
        const transitionDuration = previousScene.fadeOut;
        const combined = `joined${index}`;
        if (transitionDuration > 0) {
          filters.push(`[${current}][${next}]xfade=transition=fade:duration=${ffmpegSeconds(transitionDuration)}:offset=${ffmpegSeconds(timeline.scenes[index]!.start)}[${combined}]`);
        } else {
          filters.push(`[${current}][${next}]concat=n=2:v=1:a=0[${combined}]`);
        }
        current = combined;
      }
      const trailing = Math.max(0,
        timeline.duration - (timeline.scenes[timeline.scenes.length - 1]!.start +
          timeline.scenes[timeline.scenes.length - 1]!.duration));
      filters.push(`[${current}]tpad=stop_mode=clone:stop_duration=${ffmpegSeconds(trailing)},trim=duration=${ffmpegSeconds(timeline.duration)},setpts=PTS-STARTPTS[basevideo]`);
    } else {
      filters.push(`[scene0]trim=duration=${ffmpegSeconds(timeline.duration)}[basevideo]`);
    }
  }

  for (const [index, input] of audioIndices.entries()) {
    const track = timeline.audio[index]!;
    const trimStart = track.trimStart ?? 0;
    const trimEnd = Math.min(track.trimEnd ?? trimStart + timeline.duration,
      trimStart + Math.max(0, timeline.duration - track.at));
    filters.push(`[${input}:a]atrim=start=${ffmpegSeconds(trimStart)}:end=${ffmpegSeconds(trimEnd)},asetpts=PTS-STARTPTS,volume=${track.volume},adelay=delays=${audioDelays[index]}:all=1,apad=pad_dur=${ffmpegSeconds(timeline.duration)},atrim=duration=${ffmpegSeconds(timeline.duration)}[audio${index}]`);
    audioLabels.push(`[audio${index}]`);
  }
  const mixLabels = [...audioLabels, ...clipAudioLabels];
  if (mixLabels.length === 1) {
    filters.push(`${mixLabels[0]}atrim=duration=${ffmpegSeconds(timeline.duration)},asetpts=PTS-STARTPTS[mixedaudio]`);
  } else if (mixLabels.length > 1) {
    filters.push(`${mixLabels.join("")}amix=inputs=${mixLabels.length}:duration=longest:normalize=0,atrim=duration=${ffmpegSeconds(timeline.duration)},asetpts=PTS-STARTPTS[mixedaudio]`);
  }
  return { args, filters, videoCount, audioIndices, audioLabels: mixLabels };
}

export function timelineFilterGraph(
  timeline: MediaTimeline,
  projectRoot: string,
  width: number,
  height: number,
  overlayInputIndex?: number,
  clipAudioSources?: ReadonlySet<string>,
): { args: string[]; filterComplex: string; videoCount: number; audioIndices: number[]; audioLabels: string[] } {
  const inputs = buildTimelineInputs(timeline, projectRoot, width, height, clipAudioSources);
  if (overlayInputIndex !== undefined) {
    inputs.filters.push(`[basevideo][${overlayInputIndex}:v]overlay=shortest=1:eof_action=pass:format=auto[composite]`);
  }
  return {
    args: inputs.args,
    filterComplex: inputs.filters.join(";"),
    videoCount: inputs.videoCount,
    audioIndices: inputs.audioIndices,
    audioLabels: inputs.audioLabels,
  };
}

function fromPath(name: string): string | undefined {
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
  return undefined;
}

export function findBrowser(): string | undefined {
  const override = process.env.LINEFX_CHROME;
  if (override) {
    const direct = path.resolve(override);
    if (existsSync(direct)) return direct;
    return fromPath(override);
  }
  for (const name of ["chrome", "chromium", "google-chrome", "google-chrome-stable", "msedge"]) {
    const found = executable(name);
    if (found) return found;
  }
  const home = os.homedir();
  const knownPaths = process.platform === "darwin"
    ? [
      "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
      path.join(home, "Applications", "Google Chrome.app", "Contents", "MacOS", "Google Chrome"),
      "/Applications/Chromium.app/Contents/MacOS/Chromium",
      path.join(home, "Applications", "Chromium.app", "Contents", "MacOS", "Chromium"),
      "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
      path.join(home, "Applications", "Microsoft Edge.app", "Contents", "MacOS", "Microsoft Edge"),
    ]
    : process.platform === "linux"
      ? [
        "/usr/bin/google-chrome",
        "/usr/bin/google-chrome-stable",
        "/opt/google/chrome/google-chrome",
        "/usr/bin/chromium",
        "/usr/bin/chromium-browser",
        "/snap/bin/chromium",
        "/usr/bin/microsoft-edge",
      ]
      : [];
  return knownPaths.find((candidate) => existsSync(candidate));
}

export function executable(name: string): string | undefined {
  const found = fromPath(name);
  if (found) return found;
  if (process.platform === "win32") {
    const roots = [process.env.PROGRAMFILES, process.env["PROGRAMFILES(X86)"], process.env.LOCALAPPDATA]
      .filter((value): value is string => Boolean(value));
    const known = name === "ffmpeg" ? ["ffmpeg.exe"]
      : name === "ffprobe" ? ["ffprobe.exe"]
        : ["chrome.exe", "chromium.exe", "msedge.exe"];
    for (const root of roots) for (const file of known) {
      const candidate = name === "ffmpeg" || name === "ffprobe"
        ? path.join(root, "ffmpeg", "bin", file)
        : path.join(root, name === "chrome" ? "Google\\Chrome\\Application" : name === "chromium" ? "Chromium\\Application" : "Microsoft\\Edge\\Application", file);
      if (existsSync(candidate)) return candidate;
    }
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
renderLineFX(canvas,${time},undefined,{transparentBackground:${transparent}});
</script>`;
}

export function exportFrameCount(durationMilliseconds: number): number {
  return Math.max(1, Math.ceil(durationMilliseconds * EXPORT_FRAME_RATE / 1000));
}

export function exportFrameTime(frameIndex: number): number {
  return frameIndex * 1000 / EXPORT_FRAME_RATE;
}

const CHROME_TIMEOUT_MS = 120_000;
const FFMPEG_TIMEOUT_MS = 10 * 60_000;
const FFPROBE_TIMEOUT_MS = 15_000;

function spawnAsync(
  command: string,
  args: string[],
  timeoutMs: number,
  onStdout?: (chunk: string) => void,
): Promise<{ status: number | null; stdout: string; stderr: string; timedOut: boolean }> {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { stdio: ["ignore", "pipe", "pipe"] });
    let stdout = "";
    let stderr = "";
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      child.kill();
    }, timeoutMs);
    child.stdout?.setEncoding("utf8");
    child.stdout?.on("data", (chunk: string) => {
      stdout += chunk;
      onStdout?.(chunk);
    });
    child.stderr?.setEncoding("utf8");
    child.stderr?.on("data", (chunk) => { stderr += chunk; });
    child.once("error", (error) => {
      clearTimeout(timer);
      reject(error);
    });
    child.once("close", (status) => {
      clearTimeout(timer);
      resolve({ status, stdout, stderr, timedOut });
    });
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
  console.log(`Chrome: capturing ${path.basename(output)}.`);
  const result = await spawnAsync(browser, [
    "--headless", "--disable-gpu", "--hide-scrollbars", "--no-sandbox",
    ...alphaBackground,
    `--screenshot=${output}`, `--window-size=${width},${height}`, pathToFileURL(html).href,
  ], CHROME_TIMEOUT_MS);
  if (result.timedOut) throw new Error("Chrome capture timed out after 120 seconds.");
  if (result.status !== 0 || !existsSync(output)) {
    throw new Error(`Chrome capture failed${result.stderr ? `: ${result.stderr.trim()}` : "."}`);
  }
  console.log(`Chrome: saved ${path.basename(output)}.`);
}

async function captureFramesInBrowser(
  browser: string,
  javascript: string,
  temp: string,
  count: number,
  width: number,
  height: number,
  transparent: boolean,
): Promise<void> {
  const received = new Set<number>();
  const nextProgress = { value: Math.max(1, Math.ceil(count / 10)) };
  const server = createServer((request, response) => {
    if (request.method === "GET" && request.url === "/capture") {
      response.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
      response.end(`<!doctype html><meta charset="utf-8"><style>*{margin:0}html,body{width:${width}px;height:${height}px;overflow:hidden;background:${transparent ? "transparent" : "#101820"}}</style><canvas></canvas><script type="module">${javascript}
const canvas=document.querySelector("canvas");
await renderLineFX.loadFonts();
for(let index=0;index<${count};index++){
  renderLineFX(canvas,index*1000/${EXPORT_FRAME_RATE},undefined,{transparentBackground:${transparent}});
  const transfer=new XMLHttpRequest();
  transfer.open("POST","/frame/"+index,false);
  transfer.send(canvas.toDataURL("image/png"));
  if(transfer.status!==200)throw new Error("Frame transfer failed.");
}
document.body.dataset.capture="complete";
</script>`);
      return;
    }
    const match = request.method === "POST" ? request.url?.match(/^\/frame\/(\d+)$/) : undefined;
    const index = match ? Number(match[1]) : -1;
    if (!match || !Number.isSafeInteger(index) || index < 0 || index >= count || received.has(index)) {
      response.writeHead(404);
      response.end();
      return;
    }
    void (async () => {
      request.setEncoding("utf8");
      const chunks: string[] = [];
      for await (const chunk of request) chunks.push(String(chunk));
      const dataUrl = chunks.join("");
      const payload = dataUrl.match(/^data:image\/png;base64,([A-Za-z0-9+/=]+)$/)?.[1];
      if (!payload) throw new Error("Browser sent an invalid PNG frame.");
      const frame = path.join(temp, `frame-${String(index).padStart(6, "0")}.png`);
      await writeFile(frame, Buffer.from(payload, "base64"));
      received.add(index);
      if (received.size >= nextProgress.value || received.size === count) {
        console.log(`Chrome: captured ${received.size}/${count} frames.`);
        nextProgress.value += Math.max(1, Math.ceil(count / 10));
      }
      response.writeHead(200);
      response.end("ok");
    })().catch((error: unknown) => {
      response.writeHead(500);
      response.end(error instanceof Error ? error.message : String(error));
    });
  });
  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });
  const address = server.address();
  if (!address || typeof address === "string") {
    server.close();
    throw new Error("Unable to start the local frame-capture server.");
  }
  try {
    console.log(`Chrome: rendering ${count} frames.`);
    const result = await spawnAsync(browser, [
      "--headless", "--disable-gpu", "--hide-scrollbars", "--no-sandbox",
      "--dump-dom", `http://127.0.0.1:${address.port}/capture`,
    ], CHROME_TIMEOUT_MS);
    if (result.timedOut) throw new Error("Chrome frame capture timed out after 120 seconds.");
    if (result.status !== 0 || received.size !== count) {
      throw new Error(`Chrome frame capture failed after ${received.size} of ${count} frames${result.stderr ? `: ${result.stderr.trim()}` : "."}`);
    }
  } finally {
    await new Promise<void>((resolve, reject) =>
      server.close((error) => error ? reject(error) : resolve()));
  }
}

async function runFfmpeg(ffmpeg: string, args: string[]): Promise<void> {
  let pending = "";
  let lastReportedSecond = -1;
  const finalOutput = args[args.length - 1]!;
  const progressArgs = [
    ...args.slice(0, -1), "-progress", "pipe:1", "-nostats", finalOutput,
  ];
  console.log(`FFmpeg: rendering ${path.basename(finalOutput)}.`);
  const result = await spawnAsync(ffmpeg, progressArgs, FFMPEG_TIMEOUT_MS, (chunk) => {
    pending += chunk;
    const lines = pending.split(/\r?\n/);
    pending = lines.pop() ?? "";
    for (const line of lines) {
      const match = line.match(/^out_time_ms=(\d+)$/);
      if (!match) continue;
      const seconds = Math.floor(Number(match[1]) / 1_000_000);
      if (seconds > lastReportedSecond) {
        lastReportedSecond = seconds;
        console.log(`FFmpeg: progress ${seconds}s.`);
      }
    }
  });
  if (result.timedOut) throw new Error("FFmpeg export timed out after 10 minutes.");
  if (result.status !== 0) {
    throw new Error(`ffmpeg failed${result.stderr ? `: ${result.stderr.trim()}` : "."}`);
  }
  console.log(`FFmpeg: saved ${path.basename(finalOutput)}.`);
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
  console.log("FFmpeg: checking required encoders.");
  const result = await spawnAsync(ffmpeg, ["-hide_banner", "-encoders"], 15_000);
  if (result.timedOut) throw new Error("FFmpeg encoder probe timed out after 15 seconds.");
  if (result.status !== 0) {
    throw new Error(`Unable to probe ffmpeg encoders${result.stderr ? `: ${result.stderr.trim()}` : "."}`);
  }
  const output = `${result.stdout}\n${result.stderr}`;
  console.log("FFmpeg: encoder probe complete.");
  return {
    vp9: /\blibvpx-vp9\b/.test(output),
    x264: /\blibx264\b/.test(output),
  };
}

async function probeClipAudioSources(
  timeline: MediaTimeline,
  projectRoot: string,
): Promise<Set<string>> {
  const sources = [...new Set(timeline.scenes.flatMap((scene) =>
    scene.clips.filter((clip) => !clip.muted).map((clip) => clip.source)))];
  if (!sources.length) return new Set();
  const ffprobe = executable("ffprobe");
  if (!ffprobe) {
    throw new Error("Clip audio detection requires the ffprobe executable bundled with FFmpeg.");
  }
  const available = new Set<string>();
  for (const source of sources) {
    console.log(`FFprobe: checking audio in ${path.basename(source)}.`);
    const result = await spawnAsync(ffprobe, [
      "-v", "error", "-select_streams", "a:0", "-show_entries", "stream=index",
      "-of", "csv=p=0", projectMediaPath(projectRoot, source),
    ], FFPROBE_TIMEOUT_MS);
    if (result.timedOut) {
      throw new Error(`FFprobe audio detection timed out after 15 seconds for "${source}".`);
    }
    if (result.status !== 0) {
      throw new Error(`FFprobe couldn't inspect clip "${source}"${result.stderr ? `: ${result.stderr.trim()}` : "."}`);
    }
    if (result.stdout.trim()) available.add(source);
    console.log(`FFprobe: ${result.stdout.trim() ? "audio found" : "no audio stream"} in ${path.basename(source)}.`);
  }
  return available;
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
  timelineOptions?: TimelineExportOptions,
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
  const timeline = timelineOptions?.timeline;
  const hasVideoClips = Boolean(timeline?.scenes.some((scene) => scene.clips.length > 0));
  if (hasVideoClips && format === "svg") {
    throw new Error("SVG can't include source video. Use a PNG snapshot or export as WebM/MP4.");
  }
  if (format === "html" && (hasVideoClips || timeline?.audio.length)) {
    throw new Error("Standalone HTML export can't package timeline video or audio. Use WebM or MP4.");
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
  if (hasVideoClips && !["png", "gif", "webm", "mp4"].includes(format)) {
    throw new Error("Video clips require PNG snapshots, GIF, WebM, or MP4 export; this format cannot include source video.");
  }
  if (hasVideoClips && transparent) {
    throw new Error("Video clips are opaque, so transparent export isn't available for a video-editing timeline.");
  }
  if (format === "gif" && timeline?.audio.length) {
    throw new Error("GIF doesn't support audio tracks. Export as WebM or MP4 to include audio.");
  }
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
      if (hasVideoClips && timeline) {
        const ffmpeg = executable("ffmpeg");
        if (!ffmpeg) throw new Error("A PNG snapshot of a video timeline requires a system ffmpeg executable.");
        if (!timelineOptions) throw new Error("A video timeline snapshot requires a project root.");
        if (time >= timeline.duration) {
          throw new Error(`Snapshot time must be before the timeline end (${ffmpegSeconds(timeline.duration)}s).`);
        }
        const clipAudioSources = new Set<string>();
        const snapshotTimeline = { ...timeline, audio: [] };
        const inputs = timelineFilterGraph(snapshotTimeline, timelineOptions.projectRoot,
          info.width, info.height, undefined, clipAudioSources);
        const overlay = path.join(temp, "snapshot-overlay.png");
        const html = path.join(temp, "snapshot.html");
        await writeFile(html, captureHtml(javascript, time, info.width, info.height, true), "utf8");
        await runChrome(browser, html, overlay, info.width, info.height, true);
        const overlayInputIndex = inputs.args.filter((argument) => argument === "-i").length;
        const graph = timelineFilterGraph(snapshotTimeline, timelineOptions!.projectRoot,
          info.width, info.height, overlayInputIndex, clipAudioSources);
        const filter = `${graph.filterComplex};[composite]select='gte(t,${ffmpegSeconds(time)})',setpts=PTS-STARTPTS[still]`;
        await runFfmpeg(ffmpeg, ["-y", ...graph.args, "-loop", "1", "-framerate", String(EXPORT_FRAME_RATE),
          "-i", overlay, "-filter_complex", filter, "-map", "[still]", "-frames:v", "1", output]);
        return;
      }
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
    const composeTimeline = Boolean(timeline && (hasVideoClips || timeline.audio.length > 0));
    let clipAudioSources: Set<string> | undefined;
    if (composeTimeline && timeline) {
      if (!timelineOptions) throw new Error("Timeline export requires a project root.");
      clipAudioSources = format === "gif"
        ? new Set()
        : await probeClipAudioSources(timeline, timelineOptions.projectRoot);
      timelineFilterGraph({ ...timeline, duration }, timelineOptions.projectRoot,
        info.width, info.height, undefined, clipAudioSources);
    }
    if (format === "webm" || format === "mp4") {
      const encoders = await probeFfmpegEncoders(ffmpeg);
      if (format === "webm" && !encoders.vp9) {
        throw new Error("WebM export requires ffmpeg with the libvpx-vp9 encoder. Reinstall ffmpeg with libvpx-vp9 support.");
      }
      if (format === "mp4" && !encoders.x264) {
        throw new Error("MP4 export requires ffmpeg with the libx264 encoder. Reinstall ffmpeg with libx264 support.");
      }
    }
    const captureTransparent = transparent || (composeTimeline && hasVideoClips);
    await captureFramesInBrowser(browser, javascript, temp, frameCount,
      info.width, info.height, captureTransparent);
    const input = path.join(temp, "frame-%06d.png");
    if (composeTimeline && timeline) {
      const duration = durationOverride ?? timeline.duration;
      const exportTimeline = { ...timeline, duration };
      const inputs = timelineFilterGraph(exportTimeline, timelineOptions!.projectRoot,
        info.width, info.height, undefined, clipAudioSources);
      const frameInputIndex = inputs.args.filter((argument) => argument === "-i").length;
      const args = ["-y", ...inputs.args, "-framerate", String(EXPORT_FRAME_RATE), "-i", input];
      const graph = hasVideoClips
        ? timelineFilterGraph(exportTimeline, timelineOptions!.projectRoot, info.width, info.height,
          frameInputIndex, clipAudioSources)
        : {
          ...inputs,
          filterComplex: `${inputs.filterComplex};[${frameInputIndex}:v]null[composite]`,
        };
      if (format === "gif") {
        args.push("-filter_complex",
          `${graph.filterComplex};[composite]fps=${EXPORT_FRAME_RATE},split[gif0][gif1];[gif0]palettegen=stats_mode=diff[palette];[gif1][palette]paletteuse=dither=bayer:bayer_scale=5[gifout]`,
          "-map", "[gifout]");
      } else {
        args.push("-filter_complex", graph.filterComplex, "-map", "[composite]");
      }
      if (format !== "gif" && inputs.audioLabels.length) args.push("-map", "[mixedaudio]");
      args.push("-t", ffmpegSeconds(duration));
      if (format === "webm") {
        args.push("-c:v", "libvpx-vp9", "-b:v", "0", "-crf", "30",
          "-pix_fmt", transparent ? "yuva420p" : "yuv420p",
          ...(transparent ? ["-auto-alt-ref", "0", "-metadata:s:v:0", "alpha_mode=1"] : []));
      } else if (format === "mp4") {
        args.push("-c:v", "libx264", "-preset", "medium", "-crf", "23", "-pix_fmt", "yuv420p",
          "-movflags", "+faststart");
      } else {
        args.push("-loop", "0");
      }
      if (format === "gif") args.push("-an");
      else if (inputs.audioLabels.length) {
        args.push("-c:a", format === "webm" ? "libopus" : "aac", "-b:a", "192k");
      }
      else args.push("-an");
      await runFfmpeg(ffmpeg, [...args, output]);
      return;
    }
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
