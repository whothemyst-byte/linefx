import { readFileSync, readdirSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { compile } from "../src/compiler-api.js";
import { execute } from "../src/runtime/canvas.js";

function createCanvas(): {
  canvas: HTMLCanvasElement;
  calls: string[];
  translations: Array<[number, number]>;
  arcRadii: number[];
  gradients: Array<{ kind: "linear" | "radial"; values: number[] }>;
  gradientStops: Array<[number, string]>;
  fillRules: Array<string | undefined>;
  styles: Array<[string, unknown]>;
} {
  const calls: string[] = [];
  const translations: Array<[number, number]> = [];
  const arcRadii: number[] = [];
  const gradients: Array<{ kind: "linear" | "radial"; values: number[] }> = [];
  const gradientStops: Array<[number, string]> = [];
  const fillRules: Array<string | undefined> = [];
  const styles: Array<[string, unknown]> = [];
  const context = new Proxy({} as CanvasRenderingContext2D, {
    get(_target, key) {
      if (key === "translate") {
        return (x: number, y: number) => {
          calls.push("translate");
          translations.push([x, y]);
        };
      }
      if (key === "arc") {
        return (_x: number, _y: number, radius: number) => {
          calls.push("arc");
          arcRadii.push(radius);
        };
      }
      if (key === "createLinearGradient") {
        return (x0: number, y0: number, x1: number, y1: number) => {
          calls.push("createLinearGradient");
          gradients.push({ kind: "linear", values: [x0, y0, x1, y1] });
          return { addColorStop: (offset: number, color: string) => {
            if (!/^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i.test(color) &&
                !["coral", "gold", "ivory"].includes(color)) throw new Error("invalid color");
            gradientStops.push([offset, color]);
          } };
        };
      }
      if (key === "createRadialGradient") {
        return (x0: number, y0: number, r0: number, x1: number, y1: number, r1: number) => {
          calls.push("createRadialGradient");
          gradients.push({ kind: "radial", values: [x0, y0, r0, x1, y1, r1] });
          return { addColorStop: (offset: number, color: string) => {
            if (!/^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i.test(color) &&
                !["coral", "gold", "ivory"].includes(color)) throw new Error("invalid color");
            gradientStops.push([offset, color]);
          } };
        };
      }
      if (key === "fill") {
        return (fillRule?: string) => {
          calls.push("fill");
          fillRules.push(fillRule);
        };
      }
      if (typeof key === "string" && ["clearRect", "fillRect", "save", "restore", "rotate", "scale",
        "beginPath", "arc", "stroke", "rect", "moveTo", "lineTo", "quadraticCurveTo", "bezierCurveTo", "closePath", "fillText", "strokeText", "drawImage"].includes(key)) {
        return () => calls.push(key);
      }
      return undefined;
    },
    set(_target, key, value) {
      if (key === "fillStyle" || key === "strokeStyle") {
        calls.push(String(key));
        styles.push([String(key), value]);
      }
      return true;
    },
  });
  const canvas = {
    width: 0,
    height: 0,
    getContext: () => context,
  } as unknown as HTMLCanvasElement;
  return { canvas, calls, translations, arcRadii, gradients, gradientStops, fillRules, styles };
}

describe("canvas runtime and compiler", () => {
  it("resolves preset canvas sizes and positions relative to named layouts", () => {
    const { canvas, translations } = createCanvas();
    compile([
      "canvas preset story",
      "layout safe at 10 20 width 80 height 60",
      "circle mark in safe at top left size 20",
      "circle centerMark at center size 20",
    ].join("\n")).render(canvas);

    expect(canvas.width).toBe(1080);
    expect(canvas.height).toBe(1920);
    expect(translations).toContainEqual([10, 20]);
    expect(translations).toContainEqual([540, 960]);
  });

  it("seeks scenes and timed captions deterministically, including overlapping fades", () => {
    const source = [
      "canvas 100 100",
      "scene intro for 2s",
      "  circle first at center size 20",
      '  text caption "A line" at center size 16 from 500ms to 1500ms',
      "end",
      "scene outro for 2s",
      "  circle second at center size 20",
      "end",
      "transition intro to outro fade over 500ms",
    ].join("\n");
    const compiled = compile(source);
    const before = createCanvas();
    compiled.render(before.canvas, 250);
    expect(before.calls.filter((call) => call === "arc")).toHaveLength(1);
    expect(before.calls.filter((call) => call === "fillText")).toHaveLength(0);

    const transition = createCanvas();
    compiled.render(transition.canvas, 1750);
    expect(transition.calls.filter((call) => call === "arc")).toHaveLength(2);
    expect(transition.calls.filter((call) => call === "fillText")).toHaveLength(0);

    const caption = createCanvas();
    compiled.render(caption.canvas, 1000);
    expect(caption.calls.filter((call) => call === "fillText")).toHaveLength(1);
  });

  it("shows each scene background only during that scene and its fade", () => {
    const compiled = compile([
      "canvas 100 100",
      "scene first for 1s",
      "  background coral",
      "end",
      "scene second for 1s",
      "  background navy",
      "end",
      "transition first to second fade over 500ms",
    ].join("\n"));
    const before = createCanvas();
    compiled.render(before.canvas, 250);
    expect(before.calls.filter((call) => call === "fillRect")).toHaveLength(1);

    const transparent = createCanvas();
    compiled.render(transparent.canvas, 250, undefined, { transparentBackground: true });
    expect(transparent.calls.filter((call) => call === "fillRect")).toHaveLength(0);

    const overlap = createCanvas();
    compiled.render(overlap.canvas, 750);
    expect(overlap.calls.filter((call) => call === "fillRect")).toHaveLength(2);
  });

  it("loads local font faces before rendering and reuses the loaded face", async () => {
    const added: unknown[] = [];
    let loadCount = 0;
    class MockFontFace {
      constructor(_family: string, _source: string, _descriptors: { weight: string }) {}
      load(): Promise<MockFontFace> {
        loadCount += 1;
        return Promise.resolve(this);
      }
    }
    vi.stubGlobal("FontFace", MockFontFace);
    vi.stubGlobal("document", { fonts: { add: (font: unknown) => added.push(font) } });
    try {
      const source = [
        "canvas 100 100",
        'font "Display" weight 700 from "fonts/display.woff2"',
        'text title "Hello" at center size 24 font "Display" weight 700',
      ].join("\n");
      const compiled = compile(source, "poster.lfx", {}, {
        "fonts/display.woff2": "data:font/woff2;base64,d09GMg==",
      });
      await compiled.loadFonts();
      await compiled.loadFonts();
      expect(loadCount).toBe(1);
      expect(added).toHaveLength(1);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("draws validated local raster assets with aspect-preserving bounds", async () => {
    class MockImage {
      complete = false;
      naturalWidth = 3;
      naturalHeight = 4;
      onload: (() => void) | null = null;
      _src = "";
      get src(): string {
        return this._src;
      }
      set src(value: string) {
        this._src = value;
        queueMicrotask(() => this.onload?.());
      }
    }
    vi.stubGlobal("Image", MockImage);
    const source = 'canvas 100 100\nimage poster "assets/poster.webp" at center width 80 height 60';
    const assets = { "assets/poster.webp": "data:image/webp;base64,UklGRgAAAABXRUJQ" };
    const { canvas, calls } = createCanvas();
    expect(compile(source, "<input>", assets).render(canvas)).toBe(0);
    await Promise.resolve();
    expect(calls).toContain("drawImage");
    vi.unstubAllGlobals();
  });
  it("draws path move, quadratic, cubic, line, close with nonzero fill", () => {
    const source = [
      "canvas 640 640",
      "path ribbon at center fill coral stroke ivory 3",
      "  move 0 0",
      "  curve 20 -40 80 40 120 0",
      "  quadratic 30 20 60 40",
      "  cubic 10 20 30 40 50 60",
      "  line 100 60",
      "  close",
      "end",
    ].join("\n");
    const { canvas, calls, fillRules } = createCanvas();
    compile(source).render(canvas);
    expect(calls).toEqual(expect.arrayContaining(["moveTo", "bezierCurveTo", "quadraticCurveTo", "lineTo", "closePath", "stroke"]));
    expect(fillRules).toContain("nonzero");
  });
  it("reads, writes, appends, and nests list values", () => {
    const source = [
      "canvas 100 100",
      "let grid be [[10, 20], [30, 40]]",
      "let first be grid at 0 at 1",
      "set grid at 1 to [99, 40]",
      "add 50 to grid",
      "if grid at 0 at 1 == 20 and grid at 1 at 0 == 99 and grid at 2 == 50",
      "  background coral",
      "end",
      "circle dot at center size grid at 0 at 1 color ivory",
    ].join("\n");
    const compiled = compile(source);
    const { canvas, calls } = createCanvas();
    expect(compiled.render(canvas, 0)).toBe(0);
    expect(calls).toContain("fillRect");
    expect(calls).toContain("arc");
  });

  it("creates named gradients, sorts stops, and maps normalized bounds to shapes", () => {
    const source = [
      "canvas 640 640",
      "gradient sunset linear from 0 0 to 1 1 stop 1 gold stop 0 coral end",
      "gradient glow radial at 0.5 0.5 radius 0.5 stop 0 ivory stop 1 coral end",
      "circle sun at center size 240 fill sunset",
      "rect glowBox at 100 100 width 100 height 50 stroke glow 2",
    ].join("\n");
    const { canvas, calls, gradients, gradientStops } = createCanvas();
    compile(source).render(canvas);
    expect(calls).toContain("createLinearGradient");
    expect(calls).toContain("createRadialGradient");
    expect(gradients[0]).toEqual({ kind: "linear", values: [-120, -120, 120, 120] });
    expect(gradients[1]).toEqual({ kind: "radial", values: [0, 0, 0, 0, 0, 25] });
    expect(gradientStops).toEqual([[0, "coral"], [1, "gold"], [0, "ivory"], [1, "coral"]]);
  });

  it("reports runtime gradient offset and color failures", () => {
    const offset = compile([
      "canvas 100 100", "let bad be -0.1",
      "gradient badGradient linear from 0 0 to 1 1 stop bad coral stop 1 gold end",
      "circle sun at center size 20 fill badGradient",
    ].join("\n"));
    expect(() => offset.render(createCanvas().canvas)).toThrow(/offset must be/);
    const color = compile([
      "canvas 100 100", 'let bad be "notAColor"',
      "gradient badGradient linear from 0 0 to 1 1 stop 0 bad stop 1 gold end",
      "circle sun at center size 20 fill badGradient",
    ].join("\n"));
    expect(() => color.render(createCanvas().canvas)).toThrow(/stop color/);
  });

  it("places components at local origins, prefixes local shapes, and transforms placement identities", () => {
    const source = [
      "canvas 640 640",
      "component badge(label, tint)",
      "  circle back at center size label color tint",
      "  animate back size to label over 1s",
      "end",
      "place badge(120, coral) as hero at 320 320",
      "place badge(80, gold) as second at 100 100",
      "move hero by 10 20",
      "move second by 5 5",
    ].join("\n");
    const compiled = compile(source);
    const { canvas, translations, calls, arcRadii } = createCanvas();
    compiled.render(canvas, 1000);
    expect(translations).toEqual([[330, 340], [105, 105]]);
    expect(calls.filter((call) => call === "arc")).toHaveLength(2);
    expect(arcRadii).toEqual([60, 40]);
  });

  it("reports invalid list indexes and the list data budget", () => {
    const invalid = compile("canvas 20 20\nlet palette be [1, 2]\nlet bad be palette at 2");
    const invalidCanvas = createCanvas();
    try {
      invalid.render(invalidCanvas.canvas);
      throw new Error("Expected invalid list index to fail");
    } catch (error) {
      expect(error).toMatchObject({ code: "LINEFX-R013" });
    }

    const values = Array.from({ length: 10001 }, (_, index) => String(index)).join(", ");
    const budget = compile(`canvas 20 20\nlet data be [${values}]`);
    const budgetCanvas = createCanvas();
    try {
      budget.render(budgetCanvas.canvas);
      throw new Error("Expected list budget to fail");
    } catch (error) {
      expect(error).toMatchObject({ code: "LINEFX-R014" });
    }

    const fields = Array.from({ length: 10001 }, (_, index) => `f${index}: ${index}`).join(", ");
    const recordBudget = compile(`canvas 20 20\nlet data be { ${fields} }`);
    const recordCanvas = createCanvas();
    try {
      recordBudget.render(recordCanvas.canvas);
      throw new Error("Expected record budget to fail");
    } catch (error) {
      expect(error).toMatchObject({ code: "LINEFX-R014" });
    }
  }, 15000);

  it("reads and updates records with nested lists and missing-field diagnostics", () => {
    const source = [
      "canvas 100 100",
      'let card be { title: "LINEFX", tint: coral, sizes: [10, 20] }',
      "let cards be [{ tint: coral }]",
      "let cardTint be cards at 0.tint",
      "let title be card.title",
      "set card.tint to gold",
      "set card.sizes to [99, 20]",
      "if card.title == \"LINEFX\" and card.tint == \"gold\" and card.sizes at 0 == 99 and cardTint == \"coral\"",
      "  background coral",
      "end",
      "circle dot at center size card.sizes at 0 color ivory",
    ].join("\n");
    const compiled = compile(source);
    const { canvas, calls } = createCanvas();
    expect(compiled.render(canvas, 0)).toBe(0);
    expect(calls).toContain("fillRect");
    expect(calls).toContain("arc");

    const missing = compile("canvas 20 20\nlet card be { tint: coral }\nlet bad be card.missing");
    const missingCanvas = createCanvas();
    try {
      missing.render(missingCanvas.canvas);
      throw new Error("Expected missing field to fail");
    } catch (error) {
      expect(error).toMatchObject({ code: "LINEFX-R015" });
    }
  });

  it("generates a self-contained JavaScript renderer and draws a named shape", () => {
    const compiled = compile("canvas 200 100\nbackground ivory\ncircle sun at center size 40 color coral");
    const { canvas, calls } = createCanvas();
    expect(compiled.javascript).toContain("function renderLineFX(canvas, time = 0, input = NEUTRAL_INPUT_SNAPSHOT, options = {})");
    const renderer = new Function(`${compiled.javascript}\nreturn renderLineFX;`)() as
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

  it("converts frames at the configured rate and exposes deterministic time/frame values", () => {
    const source = [
      "canvas 200 200",
      "frame rate 60",
      "circle moon at 20 30 size 40 color coral",
      "animate moon x to time + frame over 24 frames",
    ].join("\n");
    const compiled = compile(source);
    const { canvas, translations } = createCanvas();
    compiled.render(canvas, 400);
    expect(translations).toEqual([[424, 30]]);
    expect(compiled.render(canvas, 400)).toBe(400);
    const at24fps = compile(source.replace("frame rate 60", "frame rate 24"));
    const at24Canvas = createCanvas();
    at24fps.render(at24Canvas.canvas, 400);
    expect(at24Canvas.canvas.width).toBe(200);
  });

  it("reads explicit mouse and key input snapshots", () => {
    const source = [
      "canvas 100 100",
      "circle cursor at mouse x mouse y size 24 color coral",
      'if key "Space" is down',
      "  background midnightblue",
      "end",
    ].join("\n");
    const compiled = compile(source);
    const { canvas, translations, calls } = createCanvas();
    compiled.render(canvas, 0, {
      mouse: { x: 45, y: 67 },
      keys: new Set(["Space"]),
    });
    expect(translations).toEqual([[45, 67]]);
    expect(calls).toContain("fillRect");
  });

  it("uses default 60 fps and completes 24 frames at 400 milliseconds", () => {
    const compiled = compile([
      "canvas 200 200",
      "circle moon at 20 30 size 40 color coral",
      "animate moon x to 100 over 24 frames",
    ].join("\n"));
    const { canvas, translations } = createCanvas();
    expect(compiled.render(canvas, 400)).toBe(400);
    expect(translations).toEqual([[100, 30]]);
  });

  it("targets only the most recently created shape for an unnamed animation", () => {
    const compiled = compile([
      "canvas 100 100",
      "circle first at 20 20 size 10",
      "circle second at 40 40 size 10",
      "animate x to 80 over 1s",
    ].join("\n"));
    const { canvas, translations } = createCanvas();
    compiled.render(canvas, 500);
    expect(translations).toEqual([[20, 20], [60, 40]]);
  });

  it("applies named moves and animations to every repeated shape instance", () => {
    const compiled = compile([
      "canvas 100 100",
      "for i from 0 to 2",
      "  circle dot at i * 20 20 size 10",
      "end",
      "move dot by 5 0",
      "animate dot x to 60 over 1s",
    ].join("\n"));
    const { canvas, translations } = createCanvas();
    compiled.render(canvas, 500);
    expect(translations).toEqual([[32.5, 20], [42.5, 20], [52.5, 20]]);
  });

  it("uses lexical block scopes while allowing set to update an outer variable", () => {
    const source = [
      "canvas 100 100",
      "let x be 10",
      "if true",
      "  set x to 20",
      "  let hidden be 5",
      "end",
      "for i from 0 to 1",
      "  let perLoop be i",
      "end",
      "circle dot at x 0 size 10",
    ].join("\n");
    const { canvas, translations } = createCanvas();
    compile(source).render(canvas);
    expect(translations).toEqual([[20, 0]]);
  });

  it("hoists function declarations from nested blocks", () => {
    const source = [
      "canvas 100 100",
      "if false",
      "  function doubled(value)",
      "    return value * 2",
      "  end",
      "end",
      "let size be doubled(10)",
      "circle dot at center size size",
    ].join("\n");
    const { canvas, calls } = createCanvas();
    expect(() => compile(source).render(canvas)).not.toThrow();
    expect(calls).toContain("arc");
  });

  it("reports strict numeric type errors and division or modulo by zero", () => {
    const { canvas } = createCanvas();
    const typeError = compile('canvas 100 100\ncircle dot at center size "12"').render;
    expect(() => typeError(canvas)).toThrow(/must be a number, not a string/);
    for (const operator of ["/", "%"]) {
      const source = `canvas 100 100\ncircle dot at 1 ${operator} 0 0 size 10`;
      expect(() => compile(source).render(canvas)).toThrow(/divides by zero/);
    }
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
    execute(first.canvas, compile(source).ir);
    execute(second.canvas, compile(source).ir);
    expect(first.calls).toEqual(second.calls);
    expect(first.calls.filter((call) => call === "arc")).toHaveLength(3);
  });

  it("runs pure math and color standard-library functions deterministically", () => {
    const math = [
      "canvas 100 100",
      "circle abs at center size abs(-10)",
      "circle min at center size min(8, 12)",
      "circle max at center size max(8, 12)",
      "circle clamp at center size clamp(20, 10, 14)",
      "circle floor at center size floor(2.9)",
      "circle ceil at center size ceil(2.1)",
      "circle round at center size round(2.5)",
      "circle sqrt at center size sqrt(9)",
      "circle sin at center size sin(90)",
      "circle cos at center size 10 + cos(180) * 2",
      "circle lerp at center size lerp(10, 20, 0.25)",
    ].join("\n");
    const mathCanvas = createCanvas();
    execute(mathCanvas.canvas, compile(math).ir);
    expect(mathCanvas.arcRadii).toEqual([5, 4, 6, 7, 1, 1.5, 1.5, 1.5, 0.5, 4, 6.25]);

    const color = [
      "canvas 100 100",
      "let a be rgb(255, 127, 0)",
      "let b be hsl(0, 100, 50)",
      "let c be mix(coral, gold, 0.5)",
      "let d be mix(rebeccapurple, white, 0.5)",
      "let e be lighten(coral, 0.1)",
      "let f be darken(coral, 0.1)",
      "circle a at center size 10 color a",
      "circle b at center size 10 color b",
      "circle c at center size 10 color c",
      "circle d at center size 10 color d",
      "circle e at center size 10 color e",
      "circle f at center size 10 color f",
    ].join("\n");
    const colorCanvas = createCanvas();
    execute(colorCanvas.canvas, compile(color).ir);
    expect(colorCanvas.styles.filter(([key]) => key === "fillStyle").map(([, value]) => value))
      .toEqual(["#ff7f00", "#ff0000", "#ffab28", "#b399cc", "#ffa483", "#ff5a1d"]);
  });

  it("validates standard-library ranges at runtime", () => {
    const { canvas } = createCanvas();
    expect(() => compile("canvas 100 100\nlet x be -1\ncircle dot at center size sqrt(x)").render(canvas))
      .toThrow(/Square root input must be non-negative/);
    expect(() => compile("canvas 100 100\nlet x be 300\ncircle dot at center size rgb(x, 0, 0)").render(canvas))
      .toThrow(/RGB red must be from 0 to 255/);
    expect(() => compile("canvas 100 100\nlet t be 2\ncircle dot at center size mix(coral, gold, t)").render(canvas))
      .toThrow(/Mix t must be from 0 to 1/);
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
    const examples = readdirSync(new URL("../examples/", import.meta.url)).filter((file) => file.endsWith(".lfx"));
    expect(examples).toHaveLength(35);
    for (const example of examples) {
      if (example === "brand.lfx" || example === "14-modules.lfx") continue;
      const source = readFileSync(new URL(`../examples/${example}`, import.meta.url), "utf8");
      const { canvas } = createCanvas();
      const compiled = example === "18-images.lfx"
        ? compile(source, "<input>", {
            "assets/poster.webp": `data:image/webp;base64,${readFileSync(new URL("../assets/poster.webp", import.meta.url)).toString("base64")}`,
          })
        : compile(source);
      expect(() => compiled.render(canvas), example).not.toThrow();
    }
  });

  it("compiles and renders the documented programs embedded in SPEC.md", () => {
    const spec = readFileSync(new URL("../SPEC.md", import.meta.url), "utf8");
    const programs = [...spec.matchAll(/```linefx\r?\n([\s\S]*?)\r?\n```/g)].map((match) => match[1]!);
    expect(programs).toHaveLength(25);
    const posterDataUrl = `data:image/webp;base64,${readFileSync(new URL("../assets/poster.webp", import.meta.url)).toString("base64")}`;
    const fontAssets = {
      "fonts/brand-regular.woff2": "data:font/woff2;base64,d09GMg==",
      "fonts/brand-bold.woff2": "data:font/woff2;base64,d09GMg==",
    };
    programs.forEach((source, index) => {
      if (source.trimStart().startsWith("export {")) return;
      const { canvas } = createCanvas();
      const compiled = compile(source, "<input>", { "assets/poster.webp": posterDataUrl }, fontAssets);
      expect(() => compiled.render(canvas), `SPEC example ${index + 1}`).not.toThrow();
    });
  });
});
