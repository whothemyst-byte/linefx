import {
  compileProgram,
  compileSource,
  errorFromDiagnostics,
  MAX_ASSET_BYTES,
  MAX_TOTAL_ASSET_BYTES,
  LineFXError,
  normalizeAssetPath,
  validateAssetDataUrl,
  diagnosticCodes,
  legacyExtensionWarning,
  type Diagnostic,
  type AssetMap,
  type IRProgram,
} from "./compiler-core/index.js";
import type { Program } from "./compiler-core/ast.js";
import type { SourceMapV3 } from "./compiler-core/codegen.js";
import type { CanvasSurface, InputSnapshot } from "./runtime/canvas-types.js";
import { execute } from "./runtime/canvas.js";
import { generateStandaloneRenderer } from "./runtime/standalone.js";
import { linkProject, type ProjectLoader } from "./compiler-core/modules.js";

export type { InputSnapshot } from "./runtime/canvas-types.js";
export type { AssetMap } from "./compiler-core/assets.js";
export { legacyExtensionWarning };
export { NEUTRAL_INPUT_SNAPSHOT } from "./runtime/canvas.js";

export interface CompiledLineFX {
  program: Program;
  ir: IRProgram;
  javascript: string;
  sourceMap: SourceMapV3;
  assets: AssetMap;
  warnings: Diagnostic[];
  render: (canvas: CanvasSurface, time?: number, input?: InputSnapshot) => number;
}

export type CompiledMotif = CompiledLineFX;

export function compile(source: string, sourceName = "<input>", assets: AssetMap = {}): CompiledLineFX {
  const result = compileSource(source, sourceName);
  if (!result.ok) throw errorFromDiagnostics(result.diagnostics);
  const validated = validateAssets(result.program, assets);
  const standalone = generateStandaloneRenderer(result.ir, validated);
  return {
    program: result.program,
    ir: result.ir,
    javascript: standalone.javascript,
    sourceMap: standalone.sourceMap,
    assets: validated,
    warnings: [legacyExtensionWarning(sourceName)].filter((warning): warning is Diagnostic => warning !== undefined),
    render: (canvas, time = 0, input) => execute(canvas, result.ir, time, input, validated),
  };
}

export const compileMotif = compile;

export type AssetLoader = (assetName: string) => string | undefined;

export function compileWithLoader(
  source: string,
  sourceName: string,
  loader: ProjectLoader,
  assetLoader?: AssetLoader,
): CompiledLineFX {
  const linked = linkProject(source, sourceName, loader);
  const result = compileProgram(linked.program, linked.sourceText, sourceName);
  if (!result.ok) throw errorFromDiagnostics(result.diagnostics);
  const assets: AssetMap = {};
  const imageSources = linked.program.statements
    .filter((statement): statement is Extract<Program["statements"][number], { kind: "image" }> =>
      statement.kind === "image")
    .map((statement) => normalizeAssetPath(statement.source));
  for (const sourceName of new Set(imageSources)) {
    const dataUrl = assetLoader?.(sourceName);
    if (dataUrl !== undefined) assets[sourceName] = dataUrl;
  }
  const validated = validateAssets(result.program, assets);
  const standalone = generateStandaloneRenderer(result.ir, validated);
  return {
    program: result.program,
    ir: result.ir,
    javascript: standalone.javascript,
    sourceMap: standalone.sourceMap,
    assets: validated,
    warnings: linked.deprecatedSources
      .map(legacyExtensionWarning)
      .filter((warning): warning is Diagnostic => warning !== undefined),
    render: (canvas, time = 0, input) => execute(canvas, result.ir, time, input, validated),
  };
}

export function compileProject(
  source: string,
  sourceName: string,
  files: Record<string, string>,
  assets: AssetMap = {},
): CompiledLineFX {
  const normalized = Object.fromEntries(Object.entries(files).map(([name, text]) =>
    [name.replace(/\\/g, "/").replace(/^\.\//, ""), text]));
  const entryName = sourceName.replace(/\\/g, "/").replace(/^\.\//, "");
  const normalizedAssets = Object.fromEntries(Object.entries(assets).map(([name, dataUrl]) =>
    [normalizeAssetPath(name), dataUrl]));
  return compileWithLoader(source, sourceName, (name) =>
    name === entryName ? source : normalized[name], (name) => normalizedAssets[name]);
}

function validateAssets(program: Program, assets: AssetMap): AssetMap {
  const output: AssetMap = {};
  let total = 0;
  const sources = program.statements
    .filter((statement): statement is Extract<Program["statements"][number], { kind: "image" }> =>
      statement.kind === "image")
    .map((statement) => normalizeAssetPath(statement.source));
  for (const source of new Set(sources)) {
    const dataUrl = assets[source];
    if (dataUrl === undefined) {
      throw new LineFXError(`The image asset "${source}" isn't available.`, 1, 1,
        "Add this local raster file to the project asset map.", diagnosticCodes.missingAsset);
    }
    const validated = validateAssetDataUrl(dataUrl);
    if (!validated) {
      throw new LineFXError(`The image asset "${source}" isn't a supported validated raster.`, 1, 1,
        "Use PNG, JPEG, or WebP data with a valid base64 signature; SVG isn't supported.", diagnosticCodes.unsupportedAsset);
    }
    if (validated.bytes > MAX_ASSET_BYTES) {
      throw new LineFXError(`The image asset "${source}" exceeds the 10 MiB per-file limit.`, 1, 1,
        "Use a smaller PNG, JPEG, or WebP file.", diagnosticCodes.assetTooLarge);
    }
    total += validated.bytes;
    if (total > MAX_TOTAL_ASSET_BYTES) {
      throw new LineFXError("The project image assets exceed the 25 MiB total limit.", 1, 1,
        "Use fewer or smaller raster files.", diagnosticCodes.assetTotalTooLarge);
    }
    output[source] = validated.dataUrl;
  }
  return output;
}
