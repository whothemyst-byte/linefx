import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { compile } from "../src/compiler-api.js";
import { lintLineFX } from "../src/cli/lint.js";

describe("media lint", () => {
  it("reports missing local video and audio files", async () => {
    const root = await mkdtemp(path.join(os.tmpdir(), "linefx-lint-test-"));
    try {
      await mkdir(path.join(root, "media"));
      await writeFile(path.join(root, "media", "shot.mp4"), "");
      const compiled = compile([
        "canvas 100 100",
        "scene intro for 2s",
        '  clip shot from "media/shot.mp4" trim 0s to 1s',
        "end",
        'audio score from "media/missing.wav" at 0s volume 0.5',
      ].join("\n"));
      const diagnostics = lintLineFX(compiled, "edit.lfx", root);
      expect(diagnostics).toContainEqual(expect.objectContaining({
        code: "LINEFX-W006",
        line: 5,
        message: `Media file "media/missing.wav" doesn't exist.`,
      }));
      expect(diagnostics.filter((item) => item.code === "LINEFX-W006")).toHaveLength(1);
      expect(diagnostics.some((item) => item.code === "LINEFX-W005")).toBe(false);
    } finally {
      await rm(root, { recursive: true, force: true });
    }
  });
});
