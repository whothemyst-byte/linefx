import { describe, expect, it } from "vitest";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { compile } from "../src/compiler-api.js";
import { standaloneHtml } from "../src/cli/standalone.js";
import { runCli } from "../tools/cli.js";
import { formatMotif } from "../src/cli/formatter.js";
import { renderSvg } from "../src/cli/svg.js";

describe("standalone HTML output", () => {
  it("embeds the generated renderer without external assets", () => {
    const { javascript } = compile("canvas 200 200\ncircle mark at center size 40");
    const html = standaloneHtml("Study", javascript);
    expect(html).toContain("<canvas aria-label=\"Study\"></canvas>");
    expect(html).toContain("function renderMotif(canvas, time = 0, input = NEUTRAL_INPUT_SNAPSHOT)");
    expect(html).toContain("requestAnimationFrame(frame)");
    expect(html).not.toContain("<script src=");
    expect(html).not.toContain("https://");
  });

  describe("CLI project modules", () => {
    it("checks the module example through relative project loading", async () => {
      expect(await runCli(["check", "examples/14-modules.motif"])).toBe(0);
    });
    it("checks the local image example through relative project asset loading", async () => {
      expect(await runCli(["check", "examples/18-images.motif"])).toBe(0);
    });
  });

  it("escapes file titles used in HTML", () => {
    const html = standaloneHtml("<img src=x onerror=alert(1)>", "function renderMotif() {}");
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
    const directory = mkdtempSync(path.join(process.cwd(), ".tmp-motif-"));
    const source = path.join(directory, "study.motif");
    const output = path.join(directory, "study.html");
    try {
      const sourceText = "canvas 200 200\ncircle mark at center size 40";
      writeFileSync(source, sourceText);
      expect(await runCli(["export", source, "--format", "html", "--output", output])).toBe(0);
      expect(readFileSync(output, "utf8")).toContain("function renderMotif");
    } finally {
      rmSync(directory, { recursive: true, force: true });
    }
  });

  it("creates a starter Motif file without overwriting it", async () => {
    const directory = mkdtempSync(path.join(process.cwd(), ".tmp-motif-"));
    const name = path.join(directory, "starter.motif");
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
    expect(formatMotif(source)).toBe(expected);
    expect(formatMotif(expected)).toBe(expected);
  });

  it("moves an inline block ending onto its own line", () => {
    expect(formatMotif("if true\ncircle mark at center size 40 end\n"))
      .toBe("if true\n  circle mark at center size 40\nend\n");
  });

  it("reflows long expressions at binary operators and preserves comments", () => {
    const source = "let total be alpha + beta + gamma + delta + epsilon + zeta + eta + theta + iota + kappa + lambda + mu + nu + xi + omicron + pi + rho + sigma + tau + upsilon + phi + chi + psi + omega // inline\n";
    const formatted = formatMotif(source);
    expect(formatted).toContain("\\\n");
    expect(formatted).toContain("  + ");
    expect(formatted).toContain("  // inline");
    expect(formatMotif(formatted)).toBe(formatted);
  });

  it("joins continuation input and keeps continuation formatting idempotent", () => {
    const source = "let total be alpha + \\\n  beta + gamma\n";
    expect(formatMotif(source)).toBe("let total be alpha + beta + gamma\n");
    expect(formatMotif(formatMotif(source))).toBe("let total be alpha + beta + gamma\n");
  });
});
