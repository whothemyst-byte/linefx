import { describe, expect, it } from "vitest";
import { compileSource, diagnosticCodes, MotifError } from "../src/compiler-core/index.js";
import { compileProject } from "../src/compiler-api.js";
import { execute } from "../src/runtime/canvas.js";
import type { Canvas2DContext, CanvasSurface } from "../src/runtime/canvas-types.js";
import { standaloneHtml } from "../src/cli/standalone.js";

function randomSource(seed: number, length: number): string {
  let state = seed >>> 0;
  const alphabet = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789_ .,:;{}[]()<>/\\\"'#+-*/%=&!?\n\t";
  let output = "";
  for (let index = 0; index < length; index++) {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    output += alphabet[state % alphabet.length];
  }
  return output;
}

function mockCanvas(): CanvasSurface {
  const context = new Proxy({} as Canvas2DContext, {
    get(_target, key) {
      if (typeof key === "string" && [
        "clearRect", "fillRect", "save", "restore", "translate", "rotate", "scale",
        "beginPath", "arc", "fill", "stroke", "rect", "moveTo", "lineTo", "closePath",
        "fillText", "strokeText", "drawImage", "quadraticCurveTo", "bezierCurveTo",
      ].includes(key)) return () => undefined;
      if (key === "createLinearGradient" || key === "createRadialGradient") {
        return () => ({ addColorStop: () => undefined });
      }
      return undefined;
    },
    set() {
      return true;
    },
  });
  return { width: 0, height: 0, getContext: () => context };
}

describe("untrusted-file safety and bounded fuzz", () => {
  it("compiles and safely executes 1500 deterministic malformed/odd inputs", () => {
    for (let index = 0; index < 1500; index++) {
      const source = randomSource(index + 1, index % 180);
      let result;
      try {
        result = compileSource(source, `fuzz-${index}.motif`);
      } catch (error) {
        throw new Error(`compileSource threw on fuzz case ${index}: ${error instanceof Error ? error.message : String(error)}`);
      }
      expect(result).toBeDefined();
      if (result.ok) {
        try {
          execute(mockCanvas(), result.ir, 0);
        } catch (error) {
          expect(error).toBeInstanceOf(MotifError);
        }
      }
    }
  }, 15000);

  it("rejects traversal and remote module/asset paths", () => {
    const remoteModule = 'canvas 20 20\nimport { x } from "https://example.test/x.motif"';
    expect(() => compileProject(remoteModule, "entry.motif", {})).toThrow(/Remote module URLs/);
    const escapeModule = 'canvas 20 20\nimport { x } from "../x.motif"';
    expect(() => compileProject(escapeModule, "entry.motif", {})).toThrow(/escapes the project root/);
    const remoteAsset = 'canvas 20 20\nimage poster "https://example.test/x.png" at center width 10 height 10';
    expect(() => compileProject(remoteAsset, "entry.motif", {}, {})).toThrow(/Remote image URLs/);
    const escapeAsset = 'canvas 20 20\nimage poster "../x.png" at center width 10 height 10';
    expect(() => compileProject(escapeAsset, "entry.motif", {}, {})).toThrow(/escapes the project root/);
  });

  it("escapes source text in generated JavaScript and HTML titles", () => {
    const result = compileSource('canvas 100 100\ntext label "</script><script>alert(1)</script>" at center size 20');
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.generated.code).not.toContain("</script>");
    expect(result.generated.code).not.toContain("<script>");
    expect(() => new Function(result.generated.code)).not.toThrow();
    const html = standaloneHtml("<img src=x onerror=alert(1)>", result.generated.code);
    expect(html).not.toContain("<img src=x");
    expect(html).toContain("&lt;img");
  });

  it("terminates adversarial loops at the instruction budget", () => {
    const source = "canvas 20 20\nrepeat 10000 times\n  repeat 10000 times\n  end\nend";
    const compiled = compileProject(source, "budget.motif", {});
    try {
      compiled.render(mockCanvas());
      throw new Error("Expected the instruction budget to stop execution");
    } catch (error) {
      expect(error).toMatchObject({ name: "MotifError", code: diagnosticCodes.runtimeInstructionBudget });
    }
  });

  it("rejects list/record data beyond the 10,000-value budget", () => {
    const list = compileProject("canvas 20 20\nlet data be [1, 2, 3]", "list.motif", {});
    expect(list.program.statements).toHaveLength(2);
    const values = Array.from({ length: 10001 }, (_, index) => String(index)).join(", ");
    const budget = compileProject(`canvas 20 20\nlet data be [${values}]`, "budget.motif", {});
    try {
      budget.render(mockCanvas());
      throw new Error("Expected list budget to stop execution");
    } catch (error) {
      expect(error).toMatchObject({ name: "MotifError", code: diagnosticCodes.runtimeDataBudget });
    }
  });
});
