import type { Program } from "./ast.js";
import { execute } from "./runtime.js";

export function generateJavaScript(program: Program): string {
  const serializedProgram = JSON.stringify(program).replace(/[<>&]/g, (character) => ({
    "<": "\\u003c",
    ">": "\\u003e",
    "&": "\\u0026",
  })[character]!);
  return `function renderMotif(canvas, time = 0) {\n  return (${execute.toString()})(canvas, ${serializedProgram}, time);\n}`;
}
