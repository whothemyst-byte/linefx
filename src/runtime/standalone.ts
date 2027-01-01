import { generateProgram, type SourceMapV3 } from "../compiler-core/codegen.js";
import type { IRProgram } from "../compiler-core/ir.js";
import type { AssetMap } from "../compiler-core/assets.js";
import type { FontMap } from "../compiler-core/assets.js";
import { normalizeAssetPath } from "../compiler-core/assets.js";
import { buildTimeline, type MediaTimeline } from "../compiler-core/timeline.js";
import { loadLineFXFonts } from "./fonts.js";
import { execute } from "./canvas.js";

export interface StandaloneRenderer {
  javascript: string;
  sourceMap: SourceMapV3;
}

export function generateStandaloneRenderer(
  ir: IRProgram,
  assets: AssetMap = {},
  fonts: FontMap = {},
  timeline?: MediaTimeline,
): StandaloneRenderer {
  const generated = generateProgram(ir);
  const resolvedTimeline = timeline ?? buildTimeline(ir.ast);
  const fontDefinitions = ir.ast.statements
    .filter((statement): statement is Extract<IRProgram["ast"]["statements"][number], { kind: "font" }> =>
      statement.kind === "font")
    .map((statement) => ({
      family: statement.family,
      weight: statement.weight,
      source: normalizeAssetPath(statement.source),
    }));
  const javascript = `${generated.code}
const __linefxExecute = (${execute.toString()});
const __linefxLoadFonts = (${loadLineFXFonts.toString()});
const NEUTRAL_INPUT_SNAPSHOT = { mouse: { x: 0, y: 0 }, keys: new Set() };
const __linefxAssets = ${JSON.stringify(assets)};
const __linefxFontAssets = ${JSON.stringify(fonts)};
const __linefxFontDefinitions = ${JSON.stringify(fontDefinitions)};
const __linefxTimeline = ${JSON.stringify(resolvedTimeline ?? null)};
const __linefxFontCache = new Map();
const __motifProgram = __linefxProgram;
const __motifExecute = __linefxExecute;
const __motifAssets = __linefxAssets;
function loadLineFXFonts() {
  return __linefxLoadFonts(__linefxFontAssets, __linefxFontDefinitions, __linefxFontCache);
}
function renderLineFX(canvas, time = 0, input = NEUTRAL_INPUT_SNAPSHOT, options = {}) {
  return __linefxExecute(canvas, __linefxProgram, time, input, __linefxAssets, __linefxTimeline, options);
}
renderLineFX.loadFonts = loadLineFXFonts;
renderLineFX.fontAssets = __linefxFontAssets;
renderLineFX.fontDefinitions = __linefxFontDefinitions;
function renderMotif(canvas, time = 0, input = NEUTRAL_INPUT_SNAPSHOT) {
  return renderLineFX(canvas, time, input);
}
`;
  return { javascript, sourceMap: generated.sourceMap };
}
