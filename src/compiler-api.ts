import { compileProgram, compileSource, errorFromDiagnostics, type IRProgram } from "./compiler-core/index.js";
import type { Program } from "./compiler-core/ast.js";
import type { SourceMapV3 } from "./compiler-core/codegen.js";
import type { CanvasSurface, InputSnapshot } from "./runtime/canvas-types.js";
import { execute } from "./runtime/canvas.js";
import { generateStandaloneRenderer } from "./runtime/standalone.js";
import { linkProject, type ProjectLoader } from "./compiler-core/modules.js";

export type { InputSnapshot } from "./runtime/canvas-types.js";
export { NEUTRAL_INPUT_SNAPSHOT } from "./runtime/canvas.js";

export interface CompiledMotif {
  program: Program;
  ir: IRProgram;
  javascript: string;
  sourceMap: SourceMapV3;
  render: (canvas: CanvasSurface, time?: number, input?: InputSnapshot) => number;
}

export function compile(source: string, sourceName = "<input>"): CompiledMotif {
  const result = compileSource(source, sourceName);
  if (!result.ok) throw errorFromDiagnostics(result.diagnostics);
  const standalone = generateStandaloneRenderer(result.ir);
  return {
    program: result.program,
    ir: result.ir,
    javascript: standalone.javascript,
    sourceMap: standalone.sourceMap,
    render: (canvas, time = 0, input) => execute(canvas, result.ir, time, input),
  };
}

export function compileWithLoader(source: string, sourceName: string, loader: ProjectLoader): CompiledMotif {
  const linked = linkProject(source, sourceName, loader);
  const result = compileProgram(linked.program, linked.sourceText, sourceName);
  if (!result.ok) throw errorFromDiagnostics(result.diagnostics);
  const standalone = generateStandaloneRenderer(result.ir);
  return {
    program: result.program,
    ir: result.ir,
    javascript: standalone.javascript,
    sourceMap: standalone.sourceMap,
    render: (canvas, time = 0, input) => execute(canvas, result.ir, time, input),
  };
}

export function compileProject(source: string, sourceName: string, files: Record<string, string>): CompiledMotif {
  const normalized = Object.fromEntries(Object.entries(files).map(([name, text]) =>
    [name.replace(/\\/g, "/").replace(/^\.\//, ""), text]));
  const entryName = sourceName.replace(/\\/g, "/").replace(/^\.\//, "");
  return compileWithLoader(source, sourceName, (name) =>
    name === entryName ? source : normalized[name]);
}
