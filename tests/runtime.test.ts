import { readFileSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { compile } from "../src/language/compiler.js";
import { execute } from "../src/language/runtime.js";

function createCanvas(): { canvas: HTMLCanvasElement; calls: string[] } {
  const calls: string[] = [];
  const context = new Proxy({} as CanvasRenderingContext2D, {
    get(_target, key) {
      if (typeof key === "string" && ["clearRect", "fillRect", "save", "restore", "translate", "rotate", "scale",
        "beginPath", "arc", "fill", "stroke", "rect", "moveTo", "lineTo", "closePath", "fillText", "strokeText"].includes(key)) {
        return () => calls.push(key);
      }
      return undefined;
    },
    set(_target, key) {
      if (key === "fillStyle" || key === "strokeStyle") calls.push(String(key));
      return true;
    },
  });
  const canvas = {
    width: 0,
    height: 0,
    getContext: () => context,
  } as unknown as HTMLCanvasElement;
  return { canvas, calls };
}

describe("canvas runtime and compiler", () => {
  it("generates a self-contained JavaScript renderer and draws a named shape", () => {
    const compiled = compile("canvas 200 100\nbackground ivory\ncircle sun at center size 40 color coral");
    const { canvas, calls } = createCanvas();
    expect(compiled.javascript).toContain("function renderMotif(canvas, time = 0)");
    const renderer = new Function(`${compiled.javascript}\nreturn renderMotif;`)() as
      (target: HTMLCanvasElement, time?: number) => number;
    expect(renderer(canvas, 0)).toBe(0);
    expect(canvas.width).toBe(200);
    expect(canvas.height).toBe(100);
    expect(calls).toContain("fillRect");
    expect(calls).toContain("arc");
  });

  it("escapes HTML-sensitive source text in generated JavaScript", () => {
    const compiled = compile('canvas 100 100\ntext label "</script><script>" at center size 20');
    expect(compiled.javascript).not.toContain("</script>");
    expect(compiled.javascript).toContain("\\u003c/script\\u003e");
  });

  it("updates animated properties at the requested time and supports transforms", () => {
    const source = [
      "canvas 200 200",
      "circle sun at 20 30 size 40 color coral",
      "move sun by 5 7",
      "animate sun x to 100 over 2s",
    ].join("\n");
    const compiled = compile(source);
    const { canvas, calls } = createCanvas();
    expect(compiled.render(canvas, 1000)).toBe(2000);
    expect(calls).toContain("translate");
  });

  it("runs functions, loops, seeded random, and noise deterministically", () => {
    const source = [
      "canvas 100 100",
      "seed 42",
      "function doubled(value)",
      "  return value * 2",
      "end",
      "let size be doubled(10)",
      "for i from 0 to 2",
      "  circle dot at random(10, 90) noise(i) size size color coral",
      "end",
    ].join("\n");
    const first = createCanvas();
    const second = createCanvas();
    execute(first.canvas, compile(source).program);
    execute(second.canvas, compile(source).program);
    expect(first.calls).toEqual(second.calls);
    expect(first.calls.filter((call) => call === "arc")).toHaveLength(3);
  });

  it("bounds program execution and reports a useful runtime error", () => {
    const { canvas } = createCanvas();
    const compiled = compile("canvas 20 20\nrepeat 10000 times\n  repeat 10000 times\n  end\nend");
    expect(() => compiled.render(canvas)).toThrow(/too many instructions/);
    try {
      compiled.render(canvas);
    } catch (error) {
      expect(error).toMatchObject({ line: 3, column: 3, suggestion: expect.stringContaining("loop") });
    }
  });

  it("animates named shapes inside a group and sequential timeline", () => {
    const source = [
      "canvas 100 100",
      "group orbit",
      "  circle moon at center size 20",
      "end",
      "sequence",
      "  animate moon x to 40 over 1s",
      "  animate moon y to 80 over 1s",
      "end",
      "move orbit by 2 3",
    ].join("\n");
    const { canvas, calls } = createCanvas();
    expect(compile(source).render(canvas, 1000)).toBe(2000);
    expect(calls).toContain("translate");
  });

  it("counts animations started inside called functions", () => {
    const source = [
      "canvas 100 100",
      "circle marker at center size 20",
      "function animateMarker()",
      "  animate marker x to 80 over 1s",
      "end",
      "call animateMarker()",
    ].join("\n");
    const { canvas } = createCanvas();
    expect(compile(source).render(canvas)).toBe(1000);
  });

  it("compiles and renders each documented example", () => {
    const examples = readdirSync(new URL("../examples/", import.meta.url)).filter((file) => file.endsWith(".motif"));
    expect(examples).toHaveLength(10);
    for (const example of examples) {
      const source = readFileSync(new URL(`../examples/${example}`, import.meta.url), "utf8");
      const { canvas } = createCanvas();
      expect(() => compile(source).render(canvas), example).not.toThrow();
    }
  });

  it("compiles and renders the ten programs embedded in SPEC.md", () => {
    const spec = readFileSync(new URL("../SPEC.md", import.meta.url), "utf8");
    const programs = [...spec.matchAll(/```motif\r?\n([\s\S]*?)\r?\n```/g)].map((match) => match[1]!);
    expect(programs).toHaveLength(10);
    programs.forEach((source, index) => {
      const { canvas } = createCanvas();
      expect(() => compile(source).render(canvas), `SPEC example ${index + 1}`).not.toThrow();
    });
  });
});
