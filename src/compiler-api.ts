import {
  compileProgram,
  compileSource,
  errorFromDiagnostics,
  MAX_ASSET_BYTES,
  MAX_TOTAL_ASSET_BYTES,
  LineFXError,
  normalizeAssetPath,
  validateAssetDataUrl,
  validateFontDataUrl,
  diagnosticCodes,
  buildTimeline,
  legacyExtensionWarning,
  type Diagnostic,
  type AssetMap,
  type FontMap,
  type IRProgram,
  type MediaTimeline,
} from "./compiler-core/index.js";
import type { Program } from "./compiler-core/ast.js";
import type { FontDefinition } from "./runtime/fonts.js";
import type { SourceMapV3 } from "./compiler-core/codegen.js";
import type { CanvasSurface, InputSnapshot } from "./runtime/canvas-types.js";
import { execute, type RenderOptions } from "./runtime/canvas.js";
import { generateStandaloneRenderer } from "./runtime/standalone.js";
import { loadLineFXFonts } from "./runtime/fonts.js";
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
  fonts: FontMap;
  warnings: Diagnostic[];
  timeline?: MediaTimeline;
  loadFonts: () => Promise<void>;
  render: (canvas: CanvasSurface, time?: number, input?: InputSnapshot, options?: RenderOptions) => number;
}

export type CompiledMotif = CompiledLineFX;

export function compile(
  source: string,
  sourceName = "<input>",
  assets: AssetMap = {},
  fonts: FontMap = {},
): CompiledLineFX {
  const result = compileSource(source, sourceName);
  if (!result.ok) throw errorFromDiagnostics(result.diagnostics);
  const validated = validateAssets(result.program, assets);
  const validatedFonts = validateFonts(result.program, fonts);
  const fontDefinitions = getFontDefinitions(result.program);
  const timeline = buildTimeline(result.program);
  const standalone = generateStandaloneRenderer(result.ir, validated, validatedFonts, timeline);
  const fontCache = new Map<string, Promise<void>>();
  return {
    program: result.program,
    ir: result.ir,
    javascript: standalone.javascript,
    sourceMap: standalone.sourceMap,
    assets: validated,
    fonts: validatedFonts,
    ...(timeline ? { timeline } : {}),
    warnings: [legacyExtensionWarning(sourceName)].filter((warning): warning is Diagnostic => warning !== undefined),
    loadFonts: () => loadLineFXFonts(validatedFonts, fontDefinitions, fontCache),
    render: (canvas, time = 0, input, options) => execute(canvas, result.ir, time, input, validated, timeline, options),
  };
}

export const compileMotif = compile;

export type AssetLoader = (assetName: string) => string | undefined;

export function compileWithLoader(
  source: string,
  sourceName: string,
  loader: ProjectLoader,
  assetLoader?: AssetLoader,
  fonts: FontMap = {},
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
  const fontAssets: FontMap = {};
  const fontSources = linked.program.statements
    .filter((statement): statement is Extract<Program["statements"][number], { kind: "font" }> =>
      statement.kind === "font")
    .map((statement) => normalizeAssetPath(statement.source));
  for (const fontSource of new Set(fontSources)) {
    const dataUrl = fonts[fontSource] ?? assetLoader?.(fontSource);
    if (dataUrl !== undefined) fontAssets[fontSource] = dataUrl;
  }
  const validated = validateAssets(result.program, assets);
  const validatedFonts = validateFonts(result.program, fontAssets);
  const fontDefinitions = getFontDefinitions(result.program);
  const timeline = buildTimeline(result.program);
  const standalone = generateStandaloneRenderer(result.ir, validated, validatedFonts, timeline);
  const fontCache = new Map<string, Promise<void>>();
  return {
    program: result.program,
    ir: result.ir,
    javascript: standalone.javascript,
    sourceMap: standalone.sourceMap,
    assets: validated,
    fonts: validatedFonts,
    ...(timeline ? { timeline } : {}),
    warnings: linked.deprecatedSources
      .map(legacyExtensionWarning)
      .filter((warning): warning is Diagnostic => warning !== undefined),
    loadFonts: () => loadLineFXFonts(validatedFonts, fontDefinitions, fontCache),
    render: (canvas, time = 0, input, options) => execute(canvas, result.ir, time, input, validated, timeline, options),
  };
}

export function compileProject(
  source: string,
  sourceName: string,
  files: Record<string, string>,
  assets: AssetMap = {},
  fonts: FontMap = {},
): CompiledLineFX {
  const normalized = Object.fromEntries(Object.entries(files).map(([name, text]) =>
    [name.replace(/\\/g, "/").replace(/^\.\//, ""), text]));
  const entryName = sourceName.replace(/\\/g, "/").replace(/^\.\//, "");
  const normalizedAssets = Object.fromEntries(Object.entries(assets).map(([name, dataUrl]) =>
    [normalizeAssetPath(name), dataUrl]));
  const normalizedFonts = Object.fromEntries(Object.entries(fonts).map(([name, dataUrl]) =>
    [normalizeAssetPath(name), dataUrl]));
  return compileWithLoader(source, sourceName, (name) =>
    name === entryName ? source : normalized[name], (name) =>
      normalizedAssets[name] ?? normalizedFonts[name], normalizedFonts);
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

function getFontDefinitions(program: Program): FontDefinition[] {
  return program.statements
    .filter((statement): statement is Extract<Program["statements"][number], { kind: "font" }> =>
      statement.kind === "font")
    .map((statement) => ({
      family: statement.family,
      weight: statement.weight,
      source: normalizeAssetPath(statement.source),
    }));
}

function validateFonts(program: Program, fonts: FontMap): FontMap {
  const output: FontMap = {};
  let total = 0;
  const declarations = program.statements
    .filter((statement): statement is Extract<Program["statements"][number], { kind: "font" }> =>
      statement.kind === "font");
  for (const declaration of declarations) {
    const source = normalizeAssetPath(declaration.source);
    const dataUrl = fonts[source];
    if (dataUrl === undefined) {
      throw new LineFXError(
        `The font asset "${source}" isn't available.`,
        declaration.line,
        declaration.column,
        "Add this local font file to the project assets and ensure its path matches the font declaration.",
        diagnosticCodes.missingFontAsset,
      );
    }
    const validated = validateFontDataUrl(dataUrl);
    if (!validated) {
      throw new LineFXError(
        `The font asset "${source}" isn't a supported WOFF2, TTF, or OTF file.`,
        declaration.line,
        declaration.column,
        "Use a valid local .woff2, .ttf, or .otf font file.",
        diagnosticCodes.unsupportedFont,
      );
    }
    if (validated.bytes > MAX_ASSET_BYTES) {
      throw new LineFXError(
        `The font asset "${source}" exceeds the 10 MiB per-file limit.`,
        declaration.line,
        declaration.column,
        "Use a smaller WOFF2, TTF, or OTF font file.",
        diagnosticCodes.assetTooLarge,
      );
    }
    total += validated.bytes;
    if (total > MAX_TOTAL_ASSET_BYTES) {
      throw new LineFXError(
        "The project font assets exceed the 25 MiB total limit.",
        declaration.line,
        declaration.column,
        "Use fewer or smaller font files.",
        diagnosticCodes.assetTotalTooLarge,
      );
    }
    output[source] = validated.dataUrl;
  }
  return output;
}
