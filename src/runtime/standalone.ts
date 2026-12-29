import { generateProgram, type SourceMapV3 } from "../compiler-core/codegen.js";
import type { IRProgram } from "../compiler-core/ir.js";
import { execute } from "./canvas.js";

export interface StandaloneRenderer {
  javascript: string;
  sourceMap: SourceMapV3;
}

export function generateStandaloneRenderer(ir: IRProgram): StandaloneRenderer {
  const generated = generateProgram(ir);
  const javascript = `${generated.code}
const __motifExecute = (${execute.toString()});
function renderMotif(canvas, time = 0) {
  return __motifExecute(canvas, __motifProgram, time);
}
`;
  return { javascript, sourceMap: generated.sourceMap };
}
