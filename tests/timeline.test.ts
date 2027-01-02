import { realpathSync } from "node:fs";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { compile } from "../src/compiler-api.js";
import { timelineFilterGraph } from "../src/cli/export.js";

const source = [
  "canvas preset landscape",
  "duration 5s",
  "scene opening for 3s",
  '  clip shot from "media/shot.mp4" trim 1s to 3s volume 0.5',
  '  text caption "Opening" at bottom center size 32 from 500ms to 2500ms',
  "end",
  "scene ending for 2s",
  '  clip endcard from "media/end.mp4" trim 0s to 2s mute',
  "end",
  'audio score from "media/score.mp4" at 500ms volume 0.7 trim 1s to 3s',
  'audio accent from "media/accent.wav" at 0s volume 0.2',
  "transition opening to ending fade over 500ms",
].join("\n");

describe("media timeline", () => {
  it("plans ordered scenes with overlapping transitions and explicit duration", () => {
    const timeline = compile(source).timeline;
    expect(timeline).toMatchObject({
      duration: 5000,
      scenes: [
        { name: "opening", start: 0, duration: 3000, fadeOut: 500,
          clips: [{ name: "shot", volume: 0.5, muted: false }] },
        { name: "ending", start: 2500, duration: 2000, fadeIn: 500,
          clips: [{ name: "endcard", volume: 1, muted: true }] },
      ],
      audio: [
        { name: "score", at: 500, volume: 0.7, trimStart: 1000, trimEnd: 3000 },
        { name: "accent", at: 0, volume: 0.2 },
      ],
    });
  });

  it("builds a cover-cropped FFmpeg graph with fades, overlay, trims, and audio delay", async () => {
    const root = await mkdtemp(path.join(os.tmpdir(), "linefx-media-test-"));
    try {
      await mkdir(path.join(root, "media"));
      await writeFile(path.join(root, "media", "shot.mp4"), "");
      await writeFile(path.join(root, "media", "end.mp4"), "");
      await writeFile(path.join(root, "media", "score.mp4"), "");
      await writeFile(path.join(root, "media", "accent.wav"), "");
      const timeline = compile(source).timeline!;
      const graph = timelineFilterGraph(timeline, root, 1920, 1080, 4);
      const realRoot = realpathSync(root);
      expect(graph.args).toEqual([
        "-i", path.join(realRoot, "media", "shot.mp4"),
        "-i", path.join(realRoot, "media", "end.mp4"),
        "-i", path.join(realRoot, "media", "score.mp4"),
        "-i", path.join(realRoot, "media", "accent.wav"),
      ]);
      expect(graph.filterComplex).toContain("scale=1920:1080:force_original_aspect_ratio=increase,crop=1920:1080");
      expect(graph.filterComplex).toContain("xfade=transition=fade:duration=0.5:offset=2.5");
      expect(graph.filterComplex).toContain("adelay=delays=500:all=1");
      expect(graph.filterComplex).toContain("[0:a]atrim=start=1:end=3,asetpts=PTS-STARTPTS,volume=0.5,adelay=delays=0:all=1,apad=pad_dur=5,atrim=duration=5[clipaudio0_0]");
      expect(graph.filterComplex).not.toContain("clipaudio1_0");
      expect(graph.filterComplex).toContain("[basevideo][4:v]overlay=shortest=1:eof_action=pass:format=auto[composite]");
      expect(graph.filterComplex).toContain("amix=inputs=3:duration=longest:normalize=0");
      expect(graph.filterComplex).toContain("[audio0][audio1][clipaudio0_0]amix=inputs=3:duration=longest:normalize=0");
      expect(graph.filterComplex).toContain("[2:a]atrim=start=1:end=3,asetpts=PTS-STARTPTS,volume=0.7,adelay=delays=500:all=1,apad=pad_dur=5,atrim=duration=5[audio0]");
      expect(graph.videoCount).toBe(2);
      expect(graph.audioIndices).toEqual([2, 3]);
    } finally {
      await rm(root, { recursive: true, force: true });
    }
  });
});
