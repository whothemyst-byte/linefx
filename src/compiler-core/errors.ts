export const diagnosticCodes = {
  lexNumberRange: "LINEFX-L001",
  lexSuffix: "LINEFX-L002",
  lexColor: "LINEFX-L003",
  lexEscape: "LINEFX-L004",
  lexString: "LINEFX-L005",
  lexOperator: "LINEFX-L006",
  lexCharacter: "LINEFX-L007",
  parseSyntax: "LINEFX-P001",
  duplicateFunction: "LINEFX-S001",
  duplicateShape: "LINEFX-S002",
  duplicateGroup: "LINEFX-S003",
  missingCanvas: "LINEFX-S004",
  multipleCanvases: "LINEFX-S005",
  canvasOrder: "LINEFX-S006",
  invalidQuotedColor: "LINEFX-S007",
  unknownColor: "LINEFX-S008",
  unknownVariable: "LINEFX-S009",
  unknownFunction: "LINEFX-S010",
  builtinArity: "LINEFX-S011",
  functionArity: "LINEFX-S012",
  duplicateVariable: "LINEFX-S013",
  undeclaredAssignment: "LINEFX-S014",
  unknownShape: "LINEFX-S015",
  invalidValue: "LINEFX-S016",
  duplicateParameter: "LINEFX-S017",
  returnOutsideFunction: "LINEFX-S018",
  duplicateComponent: "LINEFX-S019",
  duplicatePlacement: "LINEFX-S020",
  invalidComponentBody: "LINEFX-S021",
  unknownComponent: "LINEFX-S022",
  componentArity: "LINEFX-S023",
  duplicateExport: "LINEFX-S024",
  importCycle: "LINEFX-S025",
  missingExport: "LINEFX-S026",
  remoteImport: "LINEFX-S027",
  importEscape: "LINEFX-S028",
  missingImport: "LINEFX-S029",
  frameRateOrder: "LINEFX-S030",
  multipleFrameRates: "LINEFX-S031",
  invalidFrameRate: "LINEFX-S032",
  readOnlyTimeFrame: "LINEFX-S033",
  duplicateGradient: "LINEFX-S034",
  unknownGradient: "LINEFX-S035",
  invalidGradientOffset: "LINEFX-S036",
  invalidGradientColor: "LINEFX-S037",
  invalidGradientCoordinate: "LINEFX-S038",
  remoteAsset: "LINEFX-S039",
  assetEscape: "LINEFX-S040",
  unsupportedAsset: "LINEFX-S041",
  assetTooLarge: "LINEFX-S042",
  assetTotalTooLarge: "LINEFX-S043",
  missingAsset: "LINEFX-S044",
  duplicateLayout: "LINEFX-S045",
  unknownLayout: "LINEFX-S046",
  layoutOrder: "LINEFX-S047",
  invalidFontWeight: "LINEFX-S048",
  duplicateFont: "LINEFX-S049",
  unknownFontFamily: "LINEFX-S050",
  unsupportedFont: "LINEFX-S051",
  missingFontAsset: "LINEFX-S052",
  invalidFontDeclaration: "LINEFX-S053",
  invalidTimeline: "LINEFX-S054",
  duplicateScene: "LINEFX-S055",
  unknownScene: "LINEFX-S056",
  invalidTransition: "LINEFX-S057",
  invalidMedia: "LINEFX-S058",
  missingMedia: "LINEFX-S059",
  runtimeInstructionBudget: "LINEFX-R001",
  runtimeNumberType: "LINEFX-R002",
  runtimeNonFinite: "LINEFX-R003",
  runtimeDivisionByZero: "LINEFX-R004",
  runtimeRecursionLimit: "LINEFX-R005",
  runtimeMissingCanvas: "LINEFX-R006",
  runtimeCanvasDimensions: "LINEFX-R007",
  runtimeCanvasContext: "LINEFX-R008",
  runtimeMissingAnimationTarget: "LINEFX-R009",
  runtimeInvalidAnimationProperty: "LINEFX-R010",
  runtimeLoopLimit: "LINEFX-R011",
  runtimeListTarget: "LINEFX-R012",
  runtimeListIndex: "LINEFX-R013",
  runtimeDataBudget: "LINEFX-R014",
  runtimeMissingField: "LINEFX-R015",
  runtimeRecordTarget: "LINEFX-R016",
  runtimeInvalidGradientOffset: "LINEFX-R017",
  runtimeInvalidGradientColor: "LINEFX-R018",
  runtimeInvalidGradientCoordinate: "LINEFX-R019",
  runtimeMissingAsset: "LINEFX-R020",
  runtimeBuiltinRange: "LINEFX-R021",
  runtimeInvalidColor: "LINEFX-R022",
  runtimeInvalidLayout: "LINEFX-R023",
  deprecatedExtension: "LINEFX-W001",
  lintLowContrast: "LINEFX-W002",
  lintTextOverlap: "LINEFX-W003",
  lintTextOffCanvas: "LINEFX-W004",
  lintStaticOutput: "LINEFX-W005",
  lintMissingMedia: "LINEFX-W006",
  cliInput: "LINEFX-T001",
} as const;

export type LegacyDiagnosticCode = `MOTIF-${"L" | "P" | "S" | "R"}${number}`;
export type DiagnosticCode = typeof diagnosticCodes[keyof typeof diagnosticCodes] | LegacyDiagnosticCode;

const knownDiagnosticCodes = new Set<string>(Object.values(diagnosticCodes));
for (const code of Object.values(diagnosticCodes)) {
  if (/^LINEFX-[LPSR]\d+$/.test(code)) {
    knownDiagnosticCodes.add(code.replace(/^LINEFX-/, "MOTIF-"));
  }
}

export function isDiagnosticCode(value: unknown): value is DiagnosticCode {
  return typeof value === "string" && knownDiagnosticCodes.has(value);
}

export function legacyDiagnosticCode(code: DiagnosticCode): LegacyDiagnosticCode | undefined {
  if (!/^LINEFX-[LPSR]\d+$/.test(code)) return undefined;
  return code.replace(/^LINEFX-/, "MOTIF-") as LegacyDiagnosticCode;
}

export interface Diagnostic {
  code: DiagnosticCode;
  line: number;
  column: number;
  message: string;
  suggestion: string;
  severity?: "error" | "warning";
  sourceName?: string;
  legacyCode?: LegacyDiagnosticCode;
}

export function legacyExtensionWarning(sourceName: string): Diagnostic | undefined {
  if (!/\.motif$/i.test(sourceName)) return undefined;
  return {
    code: diagnosticCodes.deprecatedExtension,
    line: 1,
    column: 1,
    message: `The .motif extension is deprecated for "${sourceName}".`,
    suggestion: `Rename this file to .lfx and update imports that reference it.`,
    severity: "warning",
    sourceName,
  };
}

export class LineFXError extends Error {
  constructor(
    message: string,
    readonly line: number,
    readonly column: number,
    readonly suggestion: string,
    readonly code: DiagnosticCode = diagnosticCodes.parseSyntax,
    readonly diagnostics?: Diagnostic[],
  ) {
    super(message);
    this.name = "LineFXError";
  }

  get legacyCode(): LegacyDiagnosticCode | undefined {
    return legacyDiagnosticCode(this.code);
  }
}

export { LineFXError as MotifError };

export function errorFromDiagnostics(diagnostics: Diagnostic[]): LineFXError {
  const first = diagnostics[0];
  if (!first) {
    return new LineFXError("LineFX could not compile this program.", 1, 1, "Review the source and try again.");
  }
  return new LineFXError(
    first.message,
    first.line,
    first.column,
    first.suggestion,
    first.code,
    diagnostics,
  );
}
