import { mkdtemp, mkdir, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { describe, expect, it } from "vitest";
import { compile } from "../src/compiler-api.js";
import { executable, findBrowser, exportLineFX } from "../src/cli/export.js";

const ffmpeg = executable("ffmpeg");
const ffprobe = executable("ffprobe");
const canExportTimeline = Boolean(ffmpeg && ffprobe && findBrowser() &&
  spawnSync(ffmpeg!, ["-hide_banner", "-encoders"], { encoding: "utf8", timeout: 15_000 }).stdout
    .match(/\blibx264\b/));

describe("timeline media export", () => {
  it.skipIf(!canExportTimeline)("keeps clip audio at its configured volume by default", async () => {
    const root = await mkdtemp(path.join(os.tmpdir(), "linefx-clip-audio-test-"));
    try {
      await mkdir(path.join(root, "media"));
      const generated = spawnSync(ffmpeg!, [
        "-hide_banner", "-loglevel", "error", "-f", "lavfi", "-i",
        "color=c=black:s=64x64:r=30:d=0.3", "-f", "lavfi", "-i",
        "sine=frequency=440:sample_rate=48000:duration=0.3", "-shortest",
        "-c:v", "libx264", "-pix_fmt", "yuv420p", "-c:a", "aac",
        path.join(root, "media", "clip.mp4"),
      ], { timeout: 15_000 });
      expect(generated.status, generated.stderr.toString()).toBe(0);

      const compiled = compile([
        "canvas 64 64",
        "duration 300ms",
        "scene content for 300ms",
        '  clip shot from "media/clip.mp4" trim 0s to 300ms volume 0.5',
        "end",
      ].join("\n"));
      const output = path.join(root, "clip-audio.mp4");
      await exportLineFX(compiled.javascript, "mp4", output, "clip audio",
        0, false, 300, { timeline: compiled.timeline!, projectRoot: root });

      const metadata = spawnSync(ffprobe!, [
        "-v", "error", "-show_entries", "stream=codec_type", "-of", "csv=p=0", output,
      ], { encoding: "utf8", timeout: 15_000 });
      expect(metadata.status).toBe(0);
      expect(metadata.stdout.trim().split(/\r?\n/)).toContain("audio");
    } finally {
      await rm(root, { recursive: true, force: true });
    }
  }, 30_000);

  it.skipIf(!canExportTimeline)("keeps scene frames and delayed audio aligned", async () => {
    const root = await mkdtemp(path.join(os.tmpdir(), "linefx-export-test-"));
    try {
      await mkdir(path.join(root, "media"));
      for (const [name, color] of [["first", "red"], ["second", "blue"]]) {
        const generated = spawnSync(ffmpeg!, [
          "-hide_banner", "-loglevel", "error", "-f", "lavfi", "-i",
          `color=c=${color}:s=64x64:r=30:d=1`, "-an", "-c:v", "libx264",
          "-pix_fmt", "yuv420p", path.join(root, "media", `${name}.mp4`),
        ], { timeout: 15_000 });
        expect(generated.status, generated.stderr.toString()).toBe(0);
      }
      const generatedAudio = spawnSync(ffmpeg!, [
        "-hide_banner", "-loglevel", "error", "-f", "lavfi", "-i",
        "sine=frequency=440:sample_rate=48000:duration=1", "-c:a", "pcm_s16le",
        path.join(root, "media", "score.wav"),
      ], { timeout: 15_000 });
      expect(generatedAudio.status, generatedAudio.stderr.toString()).toBe(0);

      const compiled = compile([
        "canvas 64 64",
        "frame rate 30",
        "duration 1s",
        "scene first for 600ms",
        '  clip firstShot from "media/first.mp4" trim 0s to 600ms',
        "end",
        "scene second for 600ms",
        '  clip secondShot from "media/second.mp4" trim 0s to 600ms',
        "end",
        'audio score from "media/score.wav" at 200ms volume 0.5 trim 0s to 800ms',
        "transition first to second fade over 200ms",
      ].join("\n"));
      const output = path.join(root, "edit.mp4");
      await exportLineFX(compiled.javascript, "mp4", output, "alignment",
        0, false, undefined, { timeline: compiled.timeline!, projectRoot: root });

      const metadata = spawnSync(ffprobe!, [
        "-v", "error", "-show_entries", "format=duration:stream=codec_type",
        "-of", "json", output,
      ], { encoding: "utf8", timeout: 15_000 });
      expect(metadata.status).toBe(0);
      const probe = JSON.parse(metadata.stdout) as {
        format: { duration: string };
        streams: Array<{ codec_type: string }>;
      };
      expect(Number(probe.format.duration)).toBeCloseTo(1, 2);
      expect(probe.streams.map((stream) => stream.codec_type)).toEqual(["video", "audio"]);

      const sample = (time: string): Buffer => {
        const result = spawnSync(ffmpeg!, [
          "-hide_banner", "-loglevel", "error", "-i", output, "-ss", time,
          "-vf", "format=rgb24,crop=1:1:0:0", "-frames:v", "1",
          "-f", "rawvideo", "pipe:1",
        ], { timeout: 15_000 });
        expect(result.status, result.stderr.toString()).toBe(0);
        return result.stdout;
      };
      const firstPixel = sample("0.1");
      const secondPixel = sample("0.8");
      expect(firstPixel[0]).toBeGreaterThan(firstPixel[2]! * 2);
      expect(secondPixel[2]).toBeGreaterThan(secondPixel[0]! * 2);

      const silence = spawnSync(ffmpeg!, [
        "-hide_banner", "-i", output, "-af", "silencedetect=n=-45dB:d=0.05",
        "-f", "null", process.platform === "win32" ? "NUL" : "/dev/null",
      ], { encoding: "utf8", timeout: 15_000 });
      expect(silence.status).toBe(0);
      const silenceEnd = silence.stderr.match(/silence_end: ([\d.]+)/)?.[1];
      expect(silenceEnd).toBeDefined();
      expect(Number(silenceEnd)).toBeCloseTo(0.2, 1);
    } finally {
      await rm(root, { recursive: true, force: true });
    }
  }, 30_000);
});
