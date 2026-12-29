import { check } from "./semantic.js";
import { parseTokensRecovering } from "./parser.js";
import { lexRecovering } from "./lexer.js";
import { lowerToIR, type IRProgram } from "./ir.js";
import { generateProgram, type GeneratedProgram } from "./codegen.js";
import type { Program } from "./ast.js";
import type { Diagnostic } from "./errors.js";

export interface CompileSuccess {
  ok: true;
  program: Program;
  ir: IRProgram;
  generated: GeneratedProgram;
  diagnostics: [];
}

export interface CompileFailure {
  ok: false;
  diagnostics: Diagnostic[];
}

export type CompileResult = CompileSuccess | CompileFailure;

export function compileSource(source: string, sourceName = "<input>"): CompileResult {
  const lexed = lexRecovering(source);
  const parsed = parseTokensRecovering(lexed.tokens);
  const diagnostics = [...lexed.diagnostics, ...parsed.diagnostics, ...check(parsed.program)]
    .sort((left, right) => left.line - right.line || left.column - right.column);
  if (diagnostics.length > 0) return { ok: false, diagnostics };

  const ir = lowerToIR(parsed.program, source, sourceName);
  return {
    ok: true,
    program: parsed.program,
    ir,
    generated: generateProgram(ir),
    diagnostics: [],
  };
}
