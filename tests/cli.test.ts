import { describe, expect, it, vi } from "vitest";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { compile } from "../src/compiler-api.js";
import { standaloneHtml } from "../src/cli/standalone.js";
import { runCli } from "../tools/cli.js";
import { formatLineFX } from "../src/cli/formatter.js";
import { renderSvg } from "../src/cli/svg.js";
import { captureFramesParallel, probeFfmpegEncoders } from "../src/cli/export.js";

describe("standalone HTML output", () => {
  it("embeds the generated renderer without external assets", () => {
    const { javascript } = compile("canvas 200 200\ncircle mark at center size 40");
    const html = standaloneHtml("Study", javascript);
    expect(html).toContain("<canvas aria-label=\"Study\"></canvas>");
    expect(html).toContain("function renderLineFX(canvas, time = 0, input = NEUTRAL_INPUT_SNAPSHOT)");
    expect(html).toContain("requestAnimationFrame(frame)");
    expect(html).not.toContain("<script src=");
    expect(html).not.toContain("https://");
  });

  describe("CLI project modules", () => {
    it("checks the module example through relative project loading", async () => {
      expect(await runCli(["check", "examples/14-modules.lfx"])).toBe(0);
    });

    it("checks legacy .motif files and imports with a deprecation warning", async () => {
      const directory = mkdtempSync(path.join(process.cwd(), ".tmp-linefx-"));
      const source = path.join(directory, "legacy.motif");
      const warning = vi.spyOn(console, "warn").mockImplementation(() => undefined);
      try {
        writeFileSync(source, "canvas 100 100\ncircle mark at center size 20");
        expect(await runCli(["check", source])).toBe(0);
        expect(warning).toHaveBeenCalledWith(expect.stringContaining("LINEFX-W001"));
        warning.mockClear();
        const entry = path.join(directory, "entry.lfx");
        writeFileSync(entry, [
          "canvas 100 100",
          'import { tint } from "./brand.motif"',
          "circle mark at center size 20 color tint",
        ].join("\n"));
        writeFileSync(path.join(directory, "brand.motif"), "let tint be coral\nexport { tint }");
        expect(await runCli(["check", entry])).toBe(0);
        expect(warning).toHaveBeenCalledWith(expect.stringContaining("brand.motif"));
      } finally {
        warning.mockRestore();
        rmSync(directory, { recursive: true, force: true });
      }
    });
    it("checks the local image example through relative project asset loading", async () => {
      expect(await runCli(["check", "examples/18-images.lfx"])).toBe(0);
    });
  });

  it("escapes file titles used in HTML", () => {
    const html = standaloneHtml("<img src=x onerror=alert(1)>", "function renderLineFX() {}");
    expect(html).not.toContain("<img");
    expect(html).toContain("&lt;img");
  });

  it("renders a static SVG snapshot without a browser", () => {
    const { javascript } = compile("canvas 200 120\nbackground \"#101820\"\ncircle mark at center size 40 color coral");
    const svg = renderSvg(javascript, 0);
    expect(svg).toContain('width="200" height="120"');
    expect(svg).toContain('fill="#101820"');
    expect(svg).toContain('fill="coral"');
    expect(svg).toContain("<path");
  });

  it("exports standalone HTML through the CLI", async () => {
    const directory = mkdtempSync(path.join(process.cwd(), ".tmp-linefx-"));
    const source = path.join(directory, "study.lfx");
    const output = path.join(directory, "study.html");
    try {
      const sourceText = "canvas 200 200\ncircle mark at center size 40";
      writeFileSync(source, sourceText);
      expect(await runCli(["export", source, "--format", "html", "--output", output])).toBe(0);
      expect(readFileSync(output, "utf8")).toContain("function renderLineFX");
    } finally {
      rmSync(directory, { recursive: true, force: true });
    }
  });

  it("parses --time milliseconds and rejects invalid values", async () => {
    const directory = mkdtempSync(path.join(process.cwd(), ".tmp-linefx-"));
    const source = path.join(directory, "study.lfx");
    writeFileSync(source, "canvas 200 200\ncircle mark at center size 40");
    try {
      const output = path.join(directory, "study.svg");
      expect(await runCli(["export", source, "--format", "svg", "--time", "1250", "--output", output])).toBe(0);
      const { javascript } = compile("canvas 200 200\ncircle mark at center size 40");
      expect(readFileSync(output, "utf8")).toBe(renderSvg(javascript, 1250));
      expect(await runCli(["export", source, "--format", "svg", "--time=-1", "--output", path.join(directory, "bad.svg")])).toBe(1);
    } finally {
      rmSync(directory, { recursive: true, force: true });
    }
  });

  it("captures frames with bounded concurrency and deterministic completion order", async () => {
    const completed: number[] = [];
    let active = 0;
    let peak = 0;
    const results = await captureFramesParallel(9, async (index) => {
      active += 1;
      peak = Math.max(peak, active);
      await new Promise((resolve) => setTimeout(resolve, (9 - index) % 3));
      completed.push(index);
      active -= 1;
      return index;
    });
    expect(peak).toBe(4);
    expect(completed).toHaveLength(9);
    expect(completed).toEqual(expect.arrayContaining([0, 1, 2, 3, 4, 5, 6, 7, 8]));
    expect(results).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8]);
  });

  it("checks tool availability without an input file", async () => {
    expect(await runCli(["export", "--check-tools", "--format", "html"])).toBe(0);
    expect(await runCli(["export", "--check-tools", "--format", "png"])).toBeTypeOf("number");
  }, 15000);

  it("detects ffmpeg encoder availability", async () => {
    const ffmpeg = process.platform === "win32" ? "ffmpeg.exe" : "ffmpeg";
    const encoders = await probeFfmpegEncoders(ffmpeg).catch(() => undefined);
    if (encoders) {
      expect(encoders).toHaveProperty("vp9");
      expect(encoders).toHaveProperty("x264");
    }
  });

  it("creates a starter LineFX file without overwriting it", async () => {
    const directory = mkdtempSync(path.join(process.cwd(), ".tmp-linefx-"));
    const name = path.join(directory, "starter.lfx");
    try {
      expect(await runCli(["new", name])).toBe(0);
      expect(readFileSync(name, "utf8")).toContain("canvas 640 640");
      expect(await runCli(["new", name])).toBe(1);
    } finally {
      rmSync(directory, { recursive: true, force: true });
    }
  });

  it("formats indentation, block endings, and comments deterministically", () => {
    const source = `// top
canvas 640 640
if true
circle mark at center size 40 // inline
else
circle other at center size 20
end
`;
    const expected = `// top
canvas 640 640
if true
  circle mark at center size 40  // inline
else
  circle other at center size 20
end
`;
    expect(formatLineFX(source)).toBe(expected);
    expect(formatLineFX(expected)).toBe(expected);
  });

  it("moves an inline block ending onto its own line", () => {
    expect(formatLineFX("if true\ncircle mark at center size 40 end\n"))
      .toBe("if true\n  circle mark at center size 40\nend\n");
  });

  it("reflows long expressions at binary operators and preserves comments", () => {
    const source = "let total be alpha + beta + gamma + delta + epsilon + zeta + eta + theta + iota + kappa + lambda + mu + nu + xi + omicron + pi + rho + sigma + tau + upsilon + phi + chi + psi + omega // inline\n";
    const formatted = formatLineFX(source);
    expect(formatted).toContain("\\\n");
    expect(formatted).toContain("  + ");
    expect(formatted).toContain("  // inline");
    expect(formatLineFX(formatted)).toBe(formatted);
  });

  it("joins continuation input and keeps continuation formatting idempotent", () => {
    const source = "let total be alpha + \\\n  beta + gamma\n";
    expect(formatLineFX(source)).toBe("let total be alpha + beta + gamma\n");
    expect(formatLineFX(formatLineFX(source))).toBe("let total be alpha + beta + gamma\n");
  });
});
