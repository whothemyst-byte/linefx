import { describe, expect, it } from "vitest";
import { compileSource, diagnosticCodes, isDiagnosticCode } from "../src/compiler-core/index.js";

describe("portable compiler core", () => {
  it("recognizes only registered stable diagnostic codes", () => {
    expect(isDiagnosticCode(diagnosticCodes.runtimeDivisionByZero)).toBe(true);
    expect(isDiagnosticCode("MOTIF-R999")).toBe(false);
    expect(isDiagnosticCode(undefined)).toBe(false);
  });

  it("compiles source into an indexed IR and a v3 source map in Node", () => {
    const source = "canvas 100 100\ncircle dot at center size 20";
    const result = compileSource(source, "portable.motif");
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.ir.format).toBe("motif-ir");
    expect(result.ir.nodes.length).toBeGreaterThan(0);
    expect(result.generated.code).toContain("const __motifProgram =");
    expect(() => new Function(result.generated.code)).not.toThrow();
    expect(result.generated.sourceMap).toMatchObject({
      version: 3,
      sources: ["portable.motif"],
      sourcesContent: [source],
    });

    expect(result.generated.sourceMap.mappings).not.toBe("");
  });

  it("serializes HTML-sensitive text as executable JavaScript data", () => {
    const result = compileSource('canvas 100 100\ntext label "</script>" at center size 18');
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.generated.code).not.toContain("</script>");
    expect(() => new Function(result.generated.code)).not.toThrow();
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
});
