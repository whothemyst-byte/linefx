import { describe, expect, it, vi } from "vitest";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { compile } from "../src/compiler-api.js";
import { standaloneHtml } from "../src/cli/standalone.js";
import { runCli } from "../tools/cli.js";
import { formatLineFX } from "../src/cli/formatter.js";
import { renderSvg } from "../src/cli/svg.js";
import {
  captureFramesParallel,
  captureHtml,
  exportFrameCount,
  exportFrameTime,
  exportLineFX,
  findBrowser,
  probeFfmpegEncoders,
} from "../src/cli/export.js";

describe("standalone HTML output", () => {
  it("publishes repository metadata for issue and security reporting", () => {
    const packageJson = JSON.parse(readFileSync(path.join(process.cwd(), "package.json"), "utf8")) as {
      repository?: { type?: string; url?: string };
      homepage?: string;
      bugs?: { url?: string };
    };
    expect(packageJson.repository).toEqual({
      type: "git",
      url: "git+https://github.com/whothemyst-byte/linefx.git",
    });
    expect(packageJson.homepage).toBe("https://github.com/whothemyst-byte/linefx#readme");
    expect(packageJson.bugs).toEqual({
      url: "https://github.com/whothemyst-byte/linefx/issues",
    });

    expect(readFileSync("SECURITY.md", "utf8"))
      .toContain("https://github.com/whothemyst-byte/linefx/security/advisories/new");
    expect(readFileSync(".github/ISSUE_TEMPLATE/config.yml", "utf8"))
      .toContain("https://github.com/whothemyst-byte/linefx/security/advisories/new");
  });

  it("defines cross-platform CI and release package smoke coverage", () => {
    const ci = readFileSync(".github/workflows/ci.yml", "utf8");
    expect(ci).toContain("ubuntu-latest");
    expect(ci).toContain("macos-latest");
    expect(ci).toContain("windows-latest");
    expect(ci).toContain("npm run licenses");
    expect(ci).toContain("npm test");
    expect(ci).toContain("npm run build");
    expect(ci).toContain("npm run package-smoke");
    expect(ci).toContain("npm run render-smoke");

    const release = readFileSync(".github/workflows/release.yml", "utf8");
    expect(release).toContain("ubuntu-latest");
    expect(release).toContain("macos-latest");
    expect(release).toContain("windows-latest");
    expect(release).toContain("npm run package-smoke");
  });

  it("embeds the generated renderer without external assets", () => {
    const { javascript } = compile("canvas 200 200\ncircle mark at center size 40");
    const html = standaloneHtml("Study", javascript);
    expect(html).toContain("<canvas aria-label=\"Study\"></canvas>");
    expect(html).toContain("function renderLineFX(canvas, time = 0, input = NEUTRAL_INPUT_SNAPSHOT, options = {})");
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

  it("prints machine-readable check diagnostics including fixes", async () => {
    const directory = mkdtempSync(path.join(process.cwd(), ".tmp-linefx-"));
    const valid = path.join(directory, "valid.lfx");
    const invalid = path.join(directory, "invalid.lfx");
    const output = vi.spyOn(console, "log").mockImplementation(() => undefined);
    const warnings = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    try {
      writeFileSync(valid, "canvas 100 100");
      writeFileSync(invalid, "canvas 100 100\ncircle mark at center size");
      expect(await runCli(["check", valid, "--json"])).toBe(0);
      const success = JSON.parse(String(output.mock.calls.at(-1)?.[0]));
      expect(success).toEqual({ ok: true, diagnostics: [] });
      expect(await runCli(["check", "--json", invalid])).toBe(1);
      const failure = JSON.parse(String(output.mock.calls.at(-1)?.[0]));
      expect(failure.ok).toBe(false);
      expect(failure.diagnostics[0]).toMatchObject({
        severity: "error",
        line: 2,
        code: expect.stringMatching(/^LINEFX-[A-Z]\d{3}$/),
        suggestion: expect.any(String),
      });
      const legacy = path.join(directory, "legacy.motif");
      writeFileSync(legacy, "canvas 100 100");
      expect(await runCli(["check", legacy, "--json"])).toBe(0);
      const withWarning = JSON.parse(String(output.mock.calls.at(-1)?.[0]));
      expect(withWarning.diagnostics[0]).toMatchObject({ severity: "warning", code: "LINEFX-W001", line: 1 });
      expect(warnings).not.toHaveBeenCalled();
    } finally {
      output.mockRestore();
      warnings.mockRestore();
      rmSync(directory, { recursive: true, force: true });
    }
  });

  it("lints contrast, off-canvas and overlapping text, and static output", async () => {
    const directory = mkdtempSync(path.join(process.cwd(), ".tmp-linefx-"));
    const source = path.join(directory, "poster.lfx");
    const output = vi.spyOn(console, "log").mockImplementation(() => undefined);
    const errors = vi.spyOn(console, "error").mockImplementation(() => undefined);
    try {
      writeFileSync(source, [
        "canvas 100 100",
        'background "#ffffff"',
        'text first "Low contrast" at 98 50 size 20 color "#eeeeee"',
        'text second "Overlapping" at 98 50 size 20 color black',
      ].join("\n"));
      expect(await runCli(["lint", source])).toBe(0);
      const report = output.mock.calls.map(([line]) => String(line)).join("\n");
      expect(report).toContain("LINEFX-W002");
      expect(report).toContain("LINEFX-W003");
      expect(report).toContain("LINEFX-W004");
      expect(report).toContain("LINEFX-W005");
      const missing = path.join(directory, "missing-asset.lfx");
      writeFileSync(missing, 'canvas 100 100\nimage logo "assets/missing.png" at center width 40 height 40');
      expect(await runCli(["lint", missing])).toBe(1);
      expect(errors.mock.calls.flat().join("\n")).toContain("LINEFX-S044");
    } finally {
      output.mockRestore();
      errors.mockRestore();
      rmSync(directory, { recursive: true, force: true });
    }
  });

  it("prints the offline agent reference and safely initializes project guidance", async () => {
    const directory = mkdtempSync(path.join(process.cwd(), ".tmp-linefx-"));
    const output = vi.spyOn(console, "log").mockImplementation(() => undefined);
    const errors = vi.spyOn(console, "error").mockImplementation(() => undefined);
    try {
      expect(await runCli(["docs"])).toBe(0);
      const docs = String(output.mock.calls[0]?.[0]);
      expect(docs).toContain("check artwork.lfx --json");
      expect(docs).toContain("text is always centered");
      expect(docs).toContain("loop <count> times");
      expect(docs).toContain("export --time` takes integer milliseconds");
      expect(await runCli(["init", directory])).toBe(0);
      const agents = path.join(directory, "AGENTS.md");
      const skill = path.join(directory, ".agents", "skills", "linefx", "SKILL.md");
      expect(readFileSync(agents, "utf8")).toContain("LineFX project guidance");
      expect(readFileSync(skill, "utf8")).toContain("name: linefx");
      const originalAgents = readFileSync(agents, "utf8");
      expect(await runCli(["init", directory])).toBe(1);
      expect(readFileSync(agents, "utf8")).toBe(originalAgents);
      const existing = path.join(directory, "with-agents");
      mkdirSync(existing);
      const existingAgents = path.join(existing, "AGENTS.md");
      writeFileSync(existingAgents, "project-specific instructions\n");
      expect(await runCli(["init", existing])).toBe(1);
      expect(readFileSync(existingAgents, "utf8")).toBe("project-specific instructions\n");
      expect(() => readFileSync(path.join(existing, ".agents", "skills", "linefx", "SKILL.md"), "utf8")).toThrow();
    } finally {
      output.mockRestore();
      errors.mockRestore();
      rmSync(directory, { recursive: true, force: true });
    }
  });

  it("renders a requested snapshot time to SVG", async () => {
    const directory = mkdtempSync(path.join(process.cwd(), ".tmp-linefx-"));
    const source = path.join(directory, "motion.lfx");
    const output = path.join(directory, "frame.svg");
    try {
      const sourceText = "canvas 100 100\ncircle mark at center size 10\nanimate mark x to 80 over 2s";
      writeFileSync(source, sourceText);
      expect(await runCli(["snapshot", source, "--time", "1s", "--output", output])).toBe(0);
      expect(readFileSync(output, "utf8")).toBe(renderSvg(compile(sourceText).javascript, 1000));
    } finally {
      rmSync(directory, { recursive: true, force: true });
    }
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

  it("embeds local fonts and renders text weight in SVG snapshots", () => {
    const source = [
      "canvas preset square",
      'font "Display" weight 700 from "fonts/display.woff2"',
      'text title "Hello" at center size 48 font "Display" weight 700',
    ].join("\n");
    const { javascript } = compile(source, "poster.lfx", {}, {
      "fonts/display.woff2": "data:font/woff2;base64,d09GMg==",
    });
    const svg = renderSvg(javascript);
    expect(svg).toContain("@font-face");
    expect(svg).toContain('font-weight="700"');
    expect(svg).toContain('font-family="&quot;Display&quot;"');
    expect(svg).toContain("data:font/woff2;base64,d09GMg==");
  });

  it("creates transparent capture documents only when requested", () => {
    const { javascript } = compile("canvas 100 100\ncircle mark at center size 20");
    const opaque = captureHtml(javascript, 0, 100, 100);
    const alpha = captureHtml(javascript, 0, 100, 100, true);
    expect(opaque).toContain("background:#101820");
    expect(alpha).toContain("background:transparent");
    expect(alpha).toContain("await renderLineFX.loadFonts()");
  });

  it("requires a finite duration before exporting an unbounded loop", async () => {
    const directory = mkdtempSync(path.join(process.cwd(), ".tmp-linefx-"));
    const source = [
      "canvas 100 100",
      "circle mark at center size 20",
      "loop forever",
      "  animate mark x to 80 over 1s",
      "end",
    ].join("\n");
    try {
      await expect(exportLineFX(compile(source).javascript, "webm",
        path.join(directory, "loop.webm"), "loop")).rejects.toThrow("Pass --duration");
    } finally {
      rmSync(directory, { recursive: true, force: true });
    }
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

  it("loads font files from the project when building standalone HTML", async () => {
    const directory = mkdtempSync(path.join(process.cwd(), ".tmp-linefx-"));
    const source = path.join(directory, "poster.lfx");
    const fontDirectory = path.join(directory, "fonts");
    const output = path.join(directory, "poster.html");
    mkdirSync(fontDirectory);
    writeFileSync(path.join(fontDirectory, "display.woff2"), Buffer.from("wOF2"));
    writeFileSync(source, [
      "canvas 100 100",
      'font "Display" weight 700 from "fonts/display.woff2"',
      'text title "Hello" at center size 24 font "Display" weight 700',
    ].join("\n"));
    const originalCwd = process.cwd();
    try {
      process.chdir(directory);
      expect(await runCli(["build", "poster.lfx", "poster.html"])).toBe(0);
      expect(readFileSync("poster.html", "utf8")).toContain("data:font/woff2;base64,d09GMg==");
    } finally {
      process.chdir(originalCwd);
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

  it("converts millisecond durations and frame indexes at 30 fps", () => {
    expect(exportFrameCount(1000)).toBe(30);
    expect(exportFrameCount(250)).toBe(8);
    expect(exportFrameCount(0)).toBe(1);
    expect(exportFrameTime(0)).toBe(0);
    expect(exportFrameTime(1)).toBeCloseTo(1000 / 30);
  });

  it("checks tool availability without an input file", async () => {
    expect(await runCli(["export", "--check-tools", "--format", "html"])).toBe(0);
    expect(await runCli(["export", "--check-tools", "--format", "png"])).toBeTypeOf("number");
  }, 15000);

  it("uses the LINEFX_CHROME executable override", () => {
    const directory = mkdtempSync(path.join(process.cwd(), ".tmp-linefx-"));
    const browser = path.join(directory, "custom-browser");
    const previous = process.env.LINEFX_CHROME;
    try {
      writeFileSync(browser, "");
      process.env.LINEFX_CHROME = browser;
      expect(findBrowser()).toBe(browser);
    } finally {
      if (previous === undefined) delete process.env.LINEFX_CHROME;
      else process.env.LINEFX_CHROME = previous;
      rmSync(directory, { recursive: true, force: true });
    }
  });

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
