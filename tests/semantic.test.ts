import { readFileSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parse } from "../src/compiler-core/parser.js";
import { check, validate } from "../src/compiler-core/semantic.js";
import { LineFXError } from "../src/compiler-core/errors.js";

describe("semantic checks", () => {
  it("accepts every documented program", () => {
    const examples = readdirSync(new URL("../examples/", import.meta.url)).filter((file) => file.endsWith(".lfx"));
    for (const example of examples) {
      if (example === "14-modules.lfx" || example === "brand.lfx") continue;
      expect(check(parse(readFileSync(new URL(`../examples/${example}`, import.meta.url), "utf8"))), example).toEqual([]);
    }
  });

  it("checks component parameters, local shape targets, and placement identities", () => {
    const source = [
      "canvas 100 100",
      "component badge(label, tint)",
      "  circle back at center size label color tint",
      "  rotate back by 10",
      "end",
      "place badge(120, coral) as hero at 320 320",
      "place badge(80, gold) as second at 100 100",
      "rotate hero by 20",
    ].join("\n");
    expect(check(parse(source))).toEqual([]);
    expect(check(parse(source.replace("rotate hero by 20", "rotate missing by 20")))[0]?.message)
      .toContain('shape or group named "missing"');
    expect(check(parse(source.replace("place badge(120, coral)", "place badge(120)")))[0]?.message)
      .toContain("expects 2 arguments");
    expect(check(parse(source.replace("as second", "as hero")))[0]?.message)
      .toContain('placement "hero"');
  });

  it("requires static, ordered caption time ranges", () => {
    const valid = parse([
      "canvas 100 100",
      'text caption "Hello" at center size 20 from 1s to 2s',
    ].join("\n"));
    expect(check(valid)).toEqual([]);
    expect(check(parse('canvas 100 100\ntext caption "Hello" at center size 20 from start to 2s'))[0])
      .toMatchObject({ code: "LINEFX-S054", message: "Caption start must be a static time literal." });
    expect(check(parse('canvas 100 100\ntext caption "Hello" at center size 20 from 2s to 1s'))[0])
      .toMatchObject({ code: "LINEFX-S054", message: "Caption end must be later than its start." });
  });

  it("reports missing canvas, out-of-order setup, and duplicate names", () => {
    expect(check(parse("background coral"))[0]).toMatchObject({
      message: expect.stringContaining("doesn't set up a canvas"),
      line: 1,
      suggestion: expect.stringContaining("canvas"),
    });

    const issues = check(parse("circle dot at center size 20\ncanvas 100 100\ncircle dot at center size 30"));
    expect(issues.map((issue) => issue.message)).toEqual([
      'The shape "dot" is defined more than once.',
      "The canvas must be the first statement.",
    ]);
  });

  it("validates frame rate order, uniqueness, values, and read-only time/frame names", () => {
    expect(check(parse("canvas 100 100\nframe rate 60\ncircle dot at center size 10"))).toEqual([]);
    expect(check(parse("canvas 100 100\nlet x be 2s\nframe rate 60"))[0]?.code).toBe("LINEFX-S030");
    expect(check(parse("canvas 100 100\nframe rate 60\nframe rate 24"))[0]?.code).toBe("LINEFX-S031");
    expect(check(parse("canvas 100 100\nframe rate 0"))[0]?.code).toBe("LINEFX-S032");
    expect(check(parse("canvas 100 100\nlet time be 2"))[0]?.code).toBe("LINEFX-S033");
    expect(check(parse("canvas 100 100\nset frame to 2"))[0]?.code).toBe("LINEFX-S033");
    expect(check(parse("canvas 100 100\nlet x be time + frame"))[0]?.code).toBe("LINEFX-S009");
    expect(check(parse("canvas 100 100\ncircle moon at center size 10\nanimate moon x to time + frame over 24 frames"))).toEqual([]);
  });

  it("accepts contextual mouse/key input expressions", () => {
    expect(check(parse([
      "canvas 100 100",
      "circle cursor at mouse x mouse y size 24",
      'if key "Space" is down',
      "  background midnightblue",
      "end",
    ].join("\n")))).toEqual([]);
  });

  it("checks path command expressions and path shape targets", () => {
    const source = [
      "canvas 100 100",
      "path ribbon at center fill coral",
      "  move 0 0",
      "  quadratic missing 20 60 40",
      "  cubic 10 20 30 40 50 60",
      "  close",
      "end",
      "rotate ribbon by 10",
    ].join("\n");
    expect(check(parse(source))[0]?.message).toContain('variable named "missing"');
    expect(check(parse(source.replace("missing", "0").replace("rotate ribbon", "rotate absent")))[0]?.message)
      .toContain('shape or group named "absent"');
  });

  it("resolves variables, colors, functions, and shape targets", () => {
    const issues = check(parse([
      "canvas 100 100",
      "let count be missing",
      "circle dot at center size count color notAColor",
      "animate ghost x to 20 over 1s",
      "call doubled(1)",
    ].join("\n")));
    expect(issues.map((issue) => issue.message)).toEqual([
      "I can't find a variable named \"missing\".",
      "I don't recognize \"notAColor\" as a named color.",
      "I can't find a shape or group named \"ghost\".",
      "I can't find a function named \"doubled\".",
    ]);
    expect(() => validate(parse("canvas 40 40\nset count to 2"))).toThrow(LineFXError);
  });

  it("accepts quoted hex colors but rejects arbitrary quoted strings as colors", () => {
    expect(check(parse('canvas 100 100\nbackground "#f08"\ncircle dot at center size 20 fill "#ff0088"'))).toEqual([]);
    expect(check(parse('canvas 100 100\nbackground "#nothex"'))[0]?.message).toContain("3- or 6-digit hex");
  });

  it("validates gradient resources, offsets, colors, and normalized coordinates", () => {
    const source = [
      "canvas 100 100",
      "gradient sunset linear from 0 0 to 1 1 stop 1 gold stop 0 coral end",
      "circle sun at center size 20 fill sunset",
    ].join("\n");
    expect(check(parse(source))).toEqual([]);
    expect(check(parse(source.replace("stop 1 gold", "stop 2 gold")))[0]?.code).toBe("LINEFX-S036");
    expect(check(parse(source.replace("stop 1 gold", 'stop 1 "nothex"')))[0]?.code).toBe("LINEFX-S037");
    expect(check(parse(source.replace("to 1 1", "to 2 1")))[0]?.code).toBe("LINEFX-S038");
    const duplicate = [
      "canvas 100 100",
      "gradient sunset linear from 0 0 to 1 1 stop 0 coral stop 1 gold end",
      "gradient sunset radial at 0.5 0.5 radius 0.5 stop 0 ivory stop 1 coral end",
    ].join("\n");
    expect(check(parse(duplicate))[0]?.code).toBe("LINEFX-S034");
  });

  it("validates layout regions, font declarations, and text font references", () => {
    const source = [
      "canvas preset square",
      "layout safe at 10 20 width 80 height 60",
      'font "Display" weight 700 from "fonts/display.woff2"',
      'text title "Hello" in safe at center size 24 font "Display" weight 700',
    ].join("\n");
    expect(check(parse(source))).toEqual([]);

    expect(check(parse([
      "canvas 100 100",
      "circle mark in missing at center size 20",
    ].join("\n")))[0]?.code).toBe("LINEFX-S046");
    expect(check(parse([
      "canvas 100 100",
      "circle mark at center size 20",
      "layout late at 0 0 width 20 height 20",
    ].join("\n")))[0]?.code).toBe("LINEFX-S047");
    expect(check(parse([
      "canvas 100 100",
      "repeat 2 times",
      "  circle mark in safe at center size 20",
      "end",
      "layout safe at 0 0 width 20 height 20",
    ].join("\n")))[0]?.code).toBe("LINEFX-S047");
    expect(check(parse([
      "canvas 100 100",
      'font "Display" weight 450 from "fonts/display.woff2"',
    ].join("\n")))[0]?.code).toBe("LINEFX-S048");
    expect(check(parse([
      "canvas 100 100",
      'text title "Hello" at center size 24 font "Display" weight 700',
    ].join("\n")))[0]?.code).toBe("LINEFX-S050");
    expect(check(parse([
      "canvas 100 100",
      'font "Display" weight 700 from "fonts/display.otf"',
      'font "display" weight 700 from "fonts/duplicate.otf"',
    ].join("\n")))[0]?.code).toBe("LINEFX-S049");
    expect(check(parse([
      "canvas 100 100",
      'font "Display" weight 700 from "fonts/display.svg"',
    ].join("\n")))[0]?.code).toBe("LINEFX-S051");
    expect(check(parse([
      "canvas 100 100",
      "circle mark at center size 20",
      'font "Display" weight 700 from "fonts/display.woff2"',
    ].join("\n")))[0]?.code).toBe("LINEFX-S053");
  });

  it("keeps block variables local and does not capture globals in functions", () => {
    const blockLocal = check(parse([
      "canvas 100 100",
      "if true",
      "  let hidden be 5",
      "end",
      "circle dot at hidden 0 size 10",
    ].join("\n")));
    expect(blockLocal[0]?.message).toContain('variable named "hidden"');

    const loopLocal = check(parse([
      "canvas 100 100",
      "for i from 0 to 1",
      "  let inside be i",
      "end",
      "circle dot at i 0 size 10",
    ].join("\n")));
    expect(loopLocal[0]?.message).toContain('variable named "i"');

    const globalCapture = check(parse([
      "canvas 100 100",
      "let outer be 5",
      "function readOuter()",
      "  return outer",
      "end",
    ].join("\n")));
    expect(globalCapture[0]?.message).toContain('variable named "outer"');
  });

  it("checks function arity, loop steps, and return placement", () => {
    const issues = check(parse([
      "canvas 100 100",
      "function twice(value)",
      "  return value * 2",
      "end",
      "let result be twice()",
      "for i from 0 to 4 step 0",
      "  circle dot at center size 10",
      "end",
      "return",
    ].join("\n")));
    expect(issues.map((issue) => issue.message)).toEqual([
      '"twice" expects 1 argument, but got 0.',
      "A for-loop step can't be zero.",
      "Return can only be used inside a function.",
    ]);
  });

  it("checks standard-library arity and literal ranges", () => {
    expect(check(parse("canvas 100 100\nlet x be abs(-2)"))).toEqual([]);
    expect(check(parse("canvas 100 100\nlet x be abs()"))[0]?.code).toBe("LINEFX-S011");
    expect(check(parse("canvas 100 100\nlet x be sqrt(-1)"))[0]?.code).toBe("LINEFX-S016");
    expect(check(parse("canvas 100 100\nlet x be rgb(300, 0, 0)"))[0]?.code).toBe("LINEFX-S016");
    expect(check(parse("canvas 100 100\nlet x be hsl(0, 101, 50)"))[0]?.code).toBe("LINEFX-S016");
    expect(check(parse("canvas 100 100\nlet x be mix(coral, gold, 2)"))[0]?.code).toBe("LINEFX-S016");
    expect(check(parse("canvas 100 100\nlet x be lighten(coral, 2)"))[0]?.code).toBe("LINEFX-S016");
    expect(check(parse("canvas 100 100\nlet x be clamp(5, 10, 0)"))[0]?.code).toBe("LINEFX-S016");
    expect(check(parse("canvas 100 100\nlet x be lerp(0, 1, 2)"))[0]?.code).toBe("LINEFX-S016");
    expect(check(parse("canvas 100 100\nlet c be coral\nlet x be mix(c, gold, 0.5)"))).toEqual([]);
  });
});
