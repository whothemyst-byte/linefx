import { describe, expect, it } from "vitest";
import { compile } from "../src/language/compiler.js";
import { standaloneHtml } from "../src/cli/standalone.js";

describe("standalone HTML output", () => {
  it("embeds the generated renderer without external assets", () => {
    const { javascript } = compile("canvas 200 200\ncircle mark at center size 40");
    const html = standaloneHtml("Study", javascript);
    expect(html).toContain("<canvas aria-label=\"Study\"></canvas>");
    expect(html).toContain("function renderMotif(canvas, time = 0)");
    expect(html).toContain("requestAnimationFrame(frame)");
    expect(html).not.toContain("<script src=");
    expect(html).not.toContain("https://");
  });

  it("escapes file titles used in HTML", () => {
    const html = standaloneHtml("<img src=x onerror=alert(1)>", "function renderMotif() {}");
    expect(html).not.toContain("<img");
    expect(html).toContain("&lt;img");
  });
});
