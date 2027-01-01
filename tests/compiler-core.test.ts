import { describe, expect, it } from "vitest";
import {
  compileSource, diagnosticCodes, isDiagnosticCode, legacyDiagnosticCode, LineFXError, MotifError,
} from "../src/compiler-core/index.js";
import { compile, compileProject } from "../src/compiler-api.js";

function createTestCanvas() {
  const calls: string[] = [];
  const translations: Array<[number, number]> = [];
  const context = new Proxy({
    save: () => calls.push("save"),
    restore: () => calls.push("restore"),
    clearRect: () => calls.push("clearRect"),
    fillRect: () => calls.push("fillRect"),
    translate: (x: number, y: number) => translations.push([x, y]),
  }, {
    get(target, property) {
      if (property in target) return target[property as keyof typeof target];
      return () => calls.push(String(property));
    },
    set(target, property, value) {
      Reflect.set(target, property, value);
      return true;
    },
  });
  return {
    canvas: {
      width: 0,
      height: 0,
      getContext: () => context,
    } as unknown as HTMLCanvasElement,
    calls,
    translations,
  };
}

describe("portable compiler core", () => {
  it("recognizes only registered stable diagnostic codes", () => {
    expect(isDiagnosticCode(diagnosticCodes.runtimeDivisionByZero)).toBe(true);
    expect(isDiagnosticCode("MOTIF-R010")).toBe(true);
    expect(legacyDiagnosticCode(diagnosticCodes.runtimeDivisionByZero)).toBe("MOTIF-R004");
    expect(new MotifError("legacy", 1, 1, "fix")).toBeInstanceOf(LineFXError);
    expect(isDiagnosticCode("LINEFX-R999")).toBe(false);
    expect(isDiagnosticCode(undefined)).toBe(false);
  });

  it("compiles source into an indexed IR and a v3 source map in Node", () => {
    const source = "canvas 100 100\ncircle dot at center size 20";
    const result = compileSource(source, "portable.lfx");
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.ir.format).toBe("linefx-ir");
    expect(result.ir.nodes.length).toBeGreaterThan(0);
    expect(result.generated.code).toContain("const __linefxProgram =");
    expect(() => new Function(result.generated.code)).not.toThrow();
    expect(result.generated.sourceMap).toMatchObject({
      version: 3,
      sources: ["portable.lfx"],
      sourcesContent: [source],
    });

    expect(result.generated.sourceMap.mappings).not.toBe("");
  });

  it("uses a neutral input snapshot for Node rendering unless a snapshot is supplied", () => {
    const source = [
      "canvas 100 100",
      "circle cursor at mouse x mouse y size 24",
      'if key "Space" is down',
      "  background coral",
      "end",
    ].join("\n");
    const compiled = compile(source);
    const neutralInput = createTestCanvas();
    compiled.render(neutralInput.canvas);
    expect(neutralInput.translations).toEqual([[0, 0]]);
    expect(neutralInput.calls).not.toContain("fillRect");

    const suppliedInput = createTestCanvas();
    compiled.render(suppliedInput.canvas, 0, {
      mouse: { x: 45, y: 67 },
      keys: new Set(["Space"]),
    });
    expect(suppliedInput.translations).toEqual([[45, 67]]);
    expect(suppliedInput.calls).toContain("fillRect");
  });

  it("serializes HTML-sensitive text as executable JavaScript data", () => {
    const result = compileSource('canvas 100 100\ntext label "</script>" at center size 18');
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.generated.code).not.toContain("</script>");
    expect(() => new Function(result.generated.code)).not.toThrow();
  });

  it("links explicit exports and relative imports from a browser virtual-file map", () => {
    const entry = [
      "canvas 100 100",
      'import { palette, drawMark } from "./brand.lfx"',
      "call drawMark(palette at 0)",
    ].join("\n");
    const brand = [
      "let palette be [coral, ivory]",
      "function drawMark(tint)",
      "  circle mark at center size 20 color tint",
      "end",
      "export { palette, drawMark }",
    ].join("\n");
    const compiled = compileProject(entry, "entry.lfx", { "brand.lfx": brand });
    expect(compiled.program.statements.some((statement) => statement.kind === "import")).toBe(false);
    expect(compiled.javascript).toContain("drawMark");
  });

  it("loads deprecated .motif modules and returns a non-fatal warning", () => {
    const source = [
      "canvas 100 100",
      'import { palette } from "./brand.motif"',
      "circle mark at center size 20 color palette",
    ].join("\n");
    const compiled = compileProject(source, "entry.lfx", {
      "brand.motif": "let palette be coral\nexport { palette }",
    });
    expect(compiled.warnings).toMatchObject([{
      code: "LINEFX-W001",
      severity: "warning",
      sourceName: "brand.motif",
    }]);

    expect(compileProject("canvas 100 100", "legacy.motif", {}).warnings)
      .toMatchObject([{ code: "LINEFX-W001", sourceName: "legacy.motif" }]);
  });

  it("links exported gradient resources across modules", () => {
    const entry = [
      "canvas 100 100",
      'import { sunset } from "./brand.lfx"',
      "circle sun at center size 20 fill sunset",
    ].join("\n");
    const brand = "gradient sunset linear from 0 0 to 1 1 stop 0 coral stop 1 gold end\nexport { sunset }";
    const compiled = compileProject(entry, "entry.lfx", { "brand.lfx": brand });
    expect(compiled.program.statements.some((statement) => statement.kind === "gradient")).toBe(true);
  });

  it("validates image asset maps and rejects missing or unsupported raster assets", () => {
    const source = 'canvas 100 100\nimage poster "assets/poster.webp" at center width 80 height 60';
    const webp = "data:image/webp;base64,UklGRgAAAABXRUJQ";
    const compiled = compileProject(source, "entry.lfx", {}, { "assets/poster.webp": webp });
    expect(compiled.assets["assets/poster.webp"]).toBe(webp);
    expect(() => compileProject(source, "entry.lfx", {}, {})).toThrow(/isn't available/);
    expect(() => compileProject(source, "entry.lfx", {}, {
      "assets/poster.webp": "data:image/svg+xml;base64,PHN2Zz4=",
    })).toThrow(/supported validated raster/);
  });

  it("rejects duplicate exports, missing exports, cycles, remote URLs, and root escapes", () => {
    const duplicate = 'let palette be coral\nexport { palette }\nexport { palette }';
    expect(() => compileProject(duplicate, "brand.lfx", {})).toThrow(LineFXError);
    const missing = 'canvas 100 100\nimport { missing } from "./brand.lfx"';
    expect(() => compileProject(missing, "entry.lfx", { "brand.lfx": "let palette be coral\nexport { palette }" }))
      .toThrow(/doesn't export "missing"/);
    const cycle = 'canvas 100 100\nimport { b } from "./b.lfx"\nexport { a }';
    expect(() => compileProject(cycle, "a.lfx", {
      "b.lfx": 'import { a } from "./a.lfx"\nexport { b }',
    })).toThrow(/import cycle/);
    const remote = 'canvas 100 100\nimport { palette } from "https://example.com/brand.lfx"';
    expect(() => compileProject(remote, "entry.lfx", {})).toThrow(/Remote module URLs/);
    const escape = 'canvas 100 100\nimport { palette } from "../brand.lfx"';
    expect(() => compileProject(escape, "entry.lfx", {})).toThrow(/escapes the project root/);
  });

  it("collects multiple lexical, syntax, and semantic errors with stable codes", () => {
    const lexical = compileSource("canvas 100 100\n@\n^\ncircle dot at center size 10");
    expect(lexical.ok).toBe(false);
    if (lexical.ok) return;
    expect(lexical.diagnostics.map(({ code }) => code)).toEqual([
      diagnosticCodes.lexCharacter,
      diagnosticCodes.lexCharacter,
    ]);

    const syntax = compileSource("canvas 100 100\nunknown first\nunknown second");
    expect(syntax.ok).toBe(false);
    if (syntax.ok) return;
    expect(syntax.diagnostics).toHaveLength(2);
    expect(syntax.diagnostics.every(({ code }) => code === diagnosticCodes.parseSyntax)).toBe(true);

    const semantic = compileSource([
      "canvas 100 100",
      "circle first at center size missingSize",
      "circle second at center size missingColor color unknownColor",
    ].join("\n"));
    expect(semantic.ok).toBe(false);
    if (semantic.ok) return;
    expect(semantic.diagnostics.map(({ code }) => code)).toEqual([
      diagnosticCodes.unknownVariable,
      diagnosticCodes.unknownVariable,
      diagnosticCodes.unknownColor,
    ]);
  });

  it("includes the previous diagnostic identifier as a compatibility field", () => {
    const result = compileSource("canvas 100 100\ncircle mark at center size unknownSize");
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.diagnostics[0]).toMatchObject({
      code: "LINEFX-S009",
      legacyCode: "MOTIF-S009",
    });
  });
});
