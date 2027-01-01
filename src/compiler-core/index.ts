export * from "./ast.js";
export * from "./assets.js";
export { compileProgram, compileSource, type CompileFailure, type CompileResult, type CompileSuccess } from "./compiler.js";
export { linkProject, type ProjectLoader } from "./modules.js";
export { generateProgram, type GeneratedProgram, type SourceMapV3 } from "./codegen.js";
export {
  diagnosticCodes,
  isDiagnosticCode,
  legacyDiagnosticCode,
  legacyExtensionWarning,
  LineFXError,
  MotifError,
  errorFromDiagnostics,
  type Diagnostic,
  type DiagnosticCode,
  type LegacyDiagnosticCode,
} from "./errors.js";
export { lowerToIR, type IRNode, type IRProgram } from "./ir.js";
export { lex, lexRecovering, type Token, type TokenKind } from "./lexer.js";
export { parse, parseTokensRecovering, Parser } from "./parser.js";
export { check, validate } from "./semantic.js";
export { buildTimeline, type MediaTimeline, type TimedAudio, type TimedClip, type TimedScene } from "./timeline.js";
