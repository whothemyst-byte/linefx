import { readFileSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parse } from "../src/compiler-core/parser.js";
import { LineFXError } from "../src/compiler-core/errors.js";

describe("parse", () => {
  it("parses all documented programs", () => {
    const examples = readdirSync(new URL("../examples/", import.meta.url)).filter((file) => file.endsWith(".lfx"));
    expect(examples).toHaveLength(35);
    for (const example of examples) {
      expect(() => parse(readFileSync(new URL(`../examples/${example}`, import.meta.url), "utf8")), example).not.toThrow();
    }
  });

  it("parses frame rate statements and frame duration literals", () => {
    const program = parse([
      "canvas 100 100",
      "frame rate 60",
      "circle moon at center size 20",
      "animate moon x to 200 over 24 frames",
    ].join("\n"));
    expect(program.statements[1]).toMatchObject({
      kind: "frameRate", value: { kind: "literal", value: 60 },
    });
    expect(program.statements[3]).toMatchObject({
      kind: "animate", duration: { kind: "frame", value: 24 },
    });
  });

  it("parses video scenes, trims, audio tracks, transitions, and timed captions", () => {
    const program = parse([
      "canvas preset landscape",
      "duration 6s",
      "scene opening for 3s",
      '  clip shot from "media/shot.mp4" trim 1s to 4s volume 0.6',
      '  text caption "Hello" at bottom center size 32 from 500ms to 2500ms',
      "end",
      'audio score from "media/score.wav" at 0s volume 0.3 trim 1s to 3s',
      "scene ending for 2s",
      "end",
      "transition opening to ending fade over 500ms",
    ].join("\n"));
    expect(program.statements).toMatchObject([
      { kind: "canvas" },
      { kind: "duration", value: { kind: "time", value: 6000 } },
      {
        kind: "scene",
        name: "opening",
        duration: { kind: "time", value: 3000 },
        body: [
          { kind: "clip", name: "shot", source: "media/shot.mp4",
            trimStart: { kind: "time", value: 1000 }, trimEnd: { kind: "time", value: 4000 },
            volume: { kind: "literal", value: 0.6 } },
          { kind: "text", name: "caption", from: { kind: "time", value: 500 },
            to: { kind: "time", value: 2500 } },
        ],
      },
      { kind: "audio", name: "score", source: "media/score.wav",
        at: { kind: "time", value: 0 }, volume: { kind: "literal", value: 0.3 },
        trimStart: { kind: "time", value: 1000 }, trimEnd: { kind: "time", value: 3000 } },
      { kind: "scene", name: "ending" },
      { kind: "transition", from: "opening", to: "ending", duration: { kind: "time", value: 500 } },
    ]);
  });

  it("parses local raster image statements", () => {
    const program = parse([
      "canvas 100 100",
      'image poster "assets/poster.webp" at center width 480 height 640',
    ].join("\n"));
    expect(program.statements[1]).toMatchObject({
      kind: "image",
      name: "poster",
      source: "assets/poster.webp",
      position: { kind: "anchor", x: "center", y: "center" },
      width: { kind: "literal", value: 480 },
      height: { kind: "literal", value: 640 },
    });

  });

  it("parses path commands, curve alias, and exact arity", () => {
      const program = parse([
        "canvas 100 100",
        "path ribbon at center fill coral stroke ivory 3",
        "  move 0 0",
        "  curve 20 -40 80 40 120 0",
        "  quadratic 30 20 60 40",
        "  cubic 10 20 30 40 50 60",
        "  line 100 60",
        "  close",
        "end",
      ].join("\n"));
      expect(program.statements[1]).toMatchObject({
        kind: "path",
        name: "ribbon",
        position: { kind: "anchor", x: "center", y: "center" },
        style: { color: { name: "coral" }, strokeColor: { name: "ivory" }, strokeWidth: { value: 3 } },
        commands: [
          { kind: "move", x: { value: 0 }, y: { value: 0 } },
          { kind: "cubic", c1x: { value: 20 }, c1y: { kind: "unary", operator: "-", operand: { value: 40 } }, c2x: { value: 80 }, c2y: { value: 40 }, x: { value: 120 }, y: { value: 0 } },
          { kind: "quadratic", cx: { value: 30 }, cy: { value: 20 }, x: { value: 60 }, y: { value: 40 } },
          { kind: "cubic", c1x: { value: 10 }, c1y: { value: 20 }, c2x: { value: 30 }, c2y: { value: 40 }, x: { value: 50 }, y: { value: 60 } },
          { kind: "line", x: { value: 100 }, y: { value: 60 } },
          { kind: "close" },
        ],
      });
      expect(() => parse("canvas 100 100\npath p at center\n  move 0\nend")).toThrow(/wrong number|Expected/);
      expect(() => parse("canvas 100 100\npath p at center\n  close 1\nend")).toThrow(/wrong number/);
      const lines = Array.from({ length: 1001 }, (_, index) => `  line ${index} ${index}`).join("\n");
      expect(() => parse(`canvas 100 100\npath p at center\n${lines}\nend`)).toThrow(/1000 path segment limit/);
  });

  it("parses named linear and radial gradients with ordered stops", () => {
    const program = parse([
      "canvas 100 100",
      "gradient sunset linear from 0 0 to 1 1 stop 1 gold stop 0 coral end",
      "gradient glow radial at 0.5 0.5 radius 0.5 stop 0 ivory stop 1 coral end",
      "circle sun at center size 240 fill sunset",
    ].join("\n"));
    expect(program.statements[1]).toMatchObject({
      kind: "gradient", name: "sunset", type: "linear",
      from: { x: { value: 0 }, y: { value: 0 } },
      to: { x: { value: 1 }, y: { value: 1 } },
      stops: [{ offset: { value: 1 }, color: { name: "gold" } }, { offset: { value: 0 }, color: { name: "coral" } }],
    });

    expect(program.statements[2]).toMatchObject({
      kind: "gradient", name: "glow", type: "radial",
      at: { x: { value: 0.5 }, y: { value: 0.5 } },
      radius: { value: 0.5 },
      stops: [{ offset: { value: 0 } }, { offset: { value: 1 } }],
    });
  });

  it("parses mouse coordinates and key-down input expressions", () => {
    const program = parse([
      "canvas 100 100",
      "circle cursor at mouse x mouse y size 24 color coral",
      'if key "Space" is down',
      "  background midnightblue",
      "end",
    ].join("\n"));
    expect(program.statements[1]).toMatchObject({
      kind: "circle",
      position: {
        kind: "coordinates",
        x: { kind: "input", source: "mouse", axis: "x" },
        y: { kind: "input", source: "mouse", axis: "y" },
      },
    });
    expect(program.statements[2]).toMatchObject({
      kind: "if",
      condition: { kind: "input", source: "key", key: "Space" },
    });
  });

  it("builds expression trees with arithmetic precedence and boolean logic", () => {
    const program = parse("let value be 2 + 3 * 4\nif value >= 10 and not false\n  background coral\nend");
    const declaration = program.statements[0]!;
    expect(declaration.kind).toBe("let");
    if (declaration.kind === "let") {
      expect(declaration.value).toMatchObject({
        kind: "binary",
        operator: "+",
        right: { kind: "binary", operator: "*", left: { value: 3 }, right: { value: 4 } },
      });

    }
    expect(program.statements[1]).toMatchObject({
      kind: "if",
      condition: { kind: "binary", operator: "and", left: { operator: ">=" } },
    });

  });

  it("parses list literals, indexed reads, indexed writes, and append", () => {
    const program = parse([
      "canvas 100 100",
      "let palette be [coral, ivory, gold]",
      "let accent be palette at 0",
      "set palette at 1 to midnightblue",
      "add coral to palette",
    ].join("\n"));
    expect(program.statements[1]).toMatchObject({
      kind: "let",
      value: { kind: "list", elements: [{ name: "coral" }, { name: "ivory" }, { name: "gold" }] },
    });

    expect(program.statements[2]).toMatchObject({
      kind: "let",
      value: { kind: "index", target: { name: "palette" }, index: { value: 0 } },
    });

    expect(program.statements[3]).toMatchObject({
      kind: "setIndex", name: "palette", index: { value: 1 }, value: { name: "midnightblue" },
    });

    expect(program.statements[4]).toMatchObject({
      kind: "add", value: { name: "coral" }, name: "palette",
    });
  });

  it("parses component definitions and independently named placements", () => {
    const program = parse([
      "canvas 100 100",
      "component badge(label, tint)",
      "  circle back at center size label color tint",
      "end",
      "place badge(120, coral) as hero at 320 320",
    ].join("\n"));
    expect(program.statements[1]).toMatchObject({
      kind: "component",
      name: "badge",
      parameters: ["label", "tint"],
      body: [{ kind: "circle", name: "back", position: { kind: "anchor", x: "center", y: "center" } }],
    });

    expect(program.statements[2]).toMatchObject({
      kind: "place",
      component: "badge",
      arguments: [{ value: 120 }, { name: "coral" }],
      name: "hero",
      x: { value: 320 },
      y: { value: 320 },
    });

  });

  it("parses explicit exports and relative module imports", () => {
    const program = parse([
      "canvas 100 100",
      'import { palette, drawMark } from "./brand.lfx"',
      "call drawMark(palette)",
    ].join("\n"));
    expect(program.statements[1]).toMatchObject({
      kind: "import", names: ["palette", "drawMark"], source: "./brand.lfx",
    });
    const brand = parse('let palette be [coral]\nfunction drawMark(tint)\nend\nexport { palette, drawMark }');
    expect(brand.statements[2]).toMatchObject({
      kind: "export", names: ["palette", "drawMark"],
    });
  });

  it("parses record literals, field reads, field writes, and list fields", () => {
    const program = parse([
      "canvas 100 100",
      'let card be { title: "LINEFX", tint: coral, sizes: [10, 20] }',
      "let title be card.title",
      "set card.tint to gold",
      "let first be card.sizes at 0",
    ].join("\n"));
    expect(program.statements[1]).toMatchObject({
      kind: "let",
      value: { kind: "record", fields: [
        { name: "title", value: { value: "LINEFX" } },
        { name: "tint", value: { name: "coral" } },
        { name: "sizes", value: { kind: "list" } },
      ] },
    });
    expect(program.statements[2]).toMatchObject({
      kind: "let",
      value: { kind: "field", target: { name: "card" }, field: "title" },
    });
    expect(program.statements[3]).toMatchObject({
      kind: "setField", name: "card", field: "tint", value: { name: "gold" },
    });
    expect(program.statements[4]).toMatchObject({
      kind: "let",
      value: { kind: "index", target: { kind: "field", field: "sizes" }, index: { value: 0 } },
    });
  });

  it("parses nested blocks, transforms, and animations with time and easing", () => {
    const program = parse([
      "canvas 500 400",
      "group orbit",
      "  circle moon at center size 40 color ivory",
      "  parallel",
      "    animate moon x to 300 over 1s easing ease in out",
      "    animate moon opacity to 0 over 500ms",
      "  end",
      "end",
      "move orbit by 20 30",
    ].join("\n"));
    expect(program.statements[1]).toMatchObject({
      kind: "group",
      body: [{ kind: "circle" }, { kind: "parallel", body: [
        { kind: "animate", duration: { value: 1000 }, easing: "ease in out" },
        { kind: "animate", duration: { value: 500 } },
      ] }],
    });
    expect(program.statements[2]).toMatchObject({ kind: "move", name: "orbit" });
  });

  it("supports unnamed animations and unambiguous positional stroke widths", () => {
    const program = parse([
      "canvas 100 100",
      "rect card at center width 40 height 30 stroke coral 3",
      "animate size to 400 over 2s",
    ].join("\n"));
    expect(program.statements[1]).toMatchObject({
      kind: "rect",
      style: { strokeColor: { name: "coral" }, strokeWidth: { value: 3 } },
    });
    expect(program.statements[2]).toMatchObject({
      kind: "animate",
      property: "size",
      value: { value: 400 },
      duration: { value: 2000 },
    });
    if (program.statements[2]?.kind === "animate") {
      expect(program.statements[2].name).toBeUndefined();
    }
    expect(() => parse("canvas 100 100\ncircle dot at center size 10 stroke coral width 3")).toThrow();
  });

  it("reports missing syntax with a source position and a suggested fix", () => {
    try {
      parse("circle moon size 20");
      throw new Error("Expected parsing to fail");
    } catch (error) {
      expect(error).toBeInstanceOf(LineFXError);
      expect(error).toMatchObject({ line: 1, column: 13 });
      expect((error as LineFXError).suggestion).toContain("at");
    }
  });

  it("rejects unmatched blocks and unsupported animation properties", () => {
    expect(() => parse("end")).toThrow(LineFXError);
    expect(() => parse("animate sun color to coral over 1s")).toThrow(/can't animate/);
  });
});
