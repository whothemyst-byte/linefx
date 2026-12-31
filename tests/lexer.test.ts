import { describe, expect, it } from "vitest";
import { lex, lexRecovering } from "../src/compiler-core/lexer.js";
import { LineFXError } from "../src/compiler-core/errors.js";

describe("lex", () => {
  it("recognizes words, numbers, punctuation, and operators with locations", () => {
    expect(lex("let size be 12.5 + 2 * 3\n")[0]).toEqual({
      kind: "identifier",
      value: "let",
      line: 1,
      column: 1,
    });
    expect(lex("let size be 12.5 + 2 * 3\n").map((token) => token.value)).toEqual([
      "let", "size", "be", 12.5, "+", 2, "*", 3, "\n", "",
    ]);
  });

  it("normalizes line endings and skips comments without swallowing newlines", () => {
    expect(lex("canvas 10 20 // hi\r\nbackground coral").map((token) => token.value)).toEqual([
      "canvas", 10, 20, "\n", "background", "coral", "",
    ]);
  });

  it("continues a trailing backslash outside strings and comments with physical locations", () => {
    const result = lexRecovering("let x be 1 + \\\n  2\ncanvas 10 20");
    expect(result.diagnostics).toEqual([]);
    expect(result.tokens.filter((token) => token.kind !== "newline" && token.kind !== "eof")
      .map((token) => ({ value: token.value, line: token.line, column: token.column }))).toEqual([
      { value: "let", line: 1, column: 1 },
      { value: "x", line: 1, column: 5 },
      { value: "be", line: 1, column: 7 },
      { value: 1, line: 1, column: 10 },
      { value: "+", line: 1, column: 12 },
      { value: 2, line: 2, column: 3 },
      { value: "canvas", line: 3, column: 1 },
      { value: 10, line: 3, column: 8 },
      { value: 20, line: 3, column: 11 },
    ]);
    expect(result.tokens.find((token) => token.kind === "newline")).toMatchObject({
      line: 2,
      column: 4,
    });
  });

  it("does not continue backslashes inside strings or comments", () => {
    const comment = lexRecovering("// trailing \\\ncanvas 10 20");
    expect(comment.tokens.filter((token) => token.kind !== "newline" && token.kind !== "eof")
      .map((token) => token.value)).toEqual(["canvas", 10, 20]);
    const string = lexRecovering('let text be "trailing \\');
    expect(string.diagnostics).toHaveLength(1);
    expect(string.diagnostics[0]?.code).toBe("LINEFX-L004");
  });

  it("converts time literals to milliseconds", () => {
    expect(lex("2s 250ms .5s").slice(0, 3).map((token) => token.value)).toEqual([
      2000, 250, 500,
    ]);
    expect(lex("2s")[0]?.kind).toBe("time");
  });

  it("recognizes frames as a duration unit", () => {
    expect(lex("24 frames").slice(0, 1).map((token) => token.value)).toEqual([24]);
    expect(lex("24 frames")[0]?.kind).toBe("frame");
  });

  it("reads hex colors and escaped strings", () => {
    expect(lex('#f08 "#hello \\"LineFX\\"\\\\!"').slice(0, 2).map((token) => token.value)).toEqual([
      "#f08", '#hello "LineFX"\\!',
    ]);
  });

  it("reads list brackets as punctuation", () => {
    expect(lex("[coral, ivory]").map((token) => token.value)).toEqual([
      "[", "coral", ",", "ivory", "]", "",
    ]);
  });

  it("reads record braces, colons, and dot field punctuation", () => {
    expect(lex("{title: card.tint}").map((token) => token.value)).toEqual([
      "{", "title", ":", "card", ".", "tint", "}", "",
    ]);
  });

  it("reports invalid characters, suffixes, colors, and strings with actionable locations", () => {
    for (const [source, line, column] of [
      ["canvas 10\n@", 2, 1],
      ["canvas 10x", 1, 8],
      ["background #12", 1, 12],
      ['text "open', 1, 6],
    ] as const) {
      try {
        lex(source);
        throw new Error("Expected lexing to fail");
      } catch (error) {
        expect(error).toBeInstanceOf(LineFXError);
        expect(error).toMatchObject({ line, column });
        expect((error as LineFXError).suggestion.length).toBeGreaterThan(0);
      }
    }
  });
});
