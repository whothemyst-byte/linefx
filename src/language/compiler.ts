import type { Program } from "./ast.js";
import { generateJavaScript } from "./codegen.js";
import { parse } from "./parser.js";
import { validate } from "./semantic.js";
import { execute } from "./runtime.js";

export interface CompiledMotif {
  program: Program;
  javascript: string;
  render: (canvas: HTMLCanvasElement, time?: number) => number;
}

export function compile(source: string): CompiledMotif {
  const program = parse(source);
  validate(program);
  return {
    program,
    javascript: generateJavaScript(program),
    render: (canvas, time = 0) => execute(canvas, program, time),
  };
}
