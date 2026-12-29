export const diagnosticCodes = {
  lexNumberRange: "MOTIF-L001",
  lexSuffix: "MOTIF-L002",
  lexColor: "MOTIF-L003",
  lexEscape: "MOTIF-L004",
  lexString: "MOTIF-L005",
  lexOperator: "MOTIF-L006",
  lexCharacter: "MOTIF-L007",
  parseSyntax: "MOTIF-P001",
  duplicateFunction: "MOTIF-S001",
  duplicateShape: "MOTIF-S002",
  duplicateGroup: "MOTIF-S003",
  missingCanvas: "MOTIF-S004",
  multipleCanvases: "MOTIF-S005",
  canvasOrder: "MOTIF-S006",
  invalidQuotedColor: "MOTIF-S007",
  unknownColor: "MOTIF-S008",
  unknownVariable: "MOTIF-S009",
  unknownFunction: "MOTIF-S010",
  builtinArity: "MOTIF-S011",
  functionArity: "MOTIF-S012",
  duplicateVariable: "MOTIF-S013",
  undeclaredAssignment: "MOTIF-S014",
  unknownShape: "MOTIF-S015",
  invalidValue: "MOTIF-S016",
  duplicateParameter: "MOTIF-S017",
  returnOutsideFunction: "MOTIF-S018",
  duplicateComponent: "MOTIF-S019",
  duplicatePlacement: "MOTIF-S020",
  invalidComponentBody: "MOTIF-S021",
  unknownComponent: "MOTIF-S022",
  componentArity: "MOTIF-S023",
  duplicateExport: "MOTIF-S024",
  importCycle: "MOTIF-S025",
  missingExport: "MOTIF-S026",
  remoteImport: "MOTIF-S027",
  importEscape: "MOTIF-S028",
  missingImport: "MOTIF-S029",
  frameRateOrder: "MOTIF-S030",
  multipleFrameRates: "MOTIF-S031",
  invalidFrameRate: "MOTIF-S032",
  readOnlyTimeFrame: "MOTIF-S033",
  duplicateGradient: "MOTIF-S034",
  unknownGradient: "MOTIF-S035",
  invalidGradientOffset: "MOTIF-S036",
  invalidGradientColor: "MOTIF-S037",
  invalidGradientCoordinate: "MOTIF-S038",
  remoteAsset: "MOTIF-S039",
  assetEscape: "MOTIF-S040",
  unsupportedAsset: "MOTIF-S041",
  assetTooLarge: "MOTIF-S042",
  assetTotalTooLarge: "MOTIF-S043",
  missingAsset: "MOTIF-S044",
  runtimeInstructionBudget: "MOTIF-R001",
  runtimeNumberType: "MOTIF-R002",
  runtimeNonFinite: "MOTIF-R003",
  runtimeDivisionByZero: "MOTIF-R004",
  runtimeRecursionLimit: "MOTIF-R005",
  runtimeMissingCanvas: "MOTIF-R006",
  runtimeCanvasDimensions: "MOTIF-R007",
  runtimeCanvasContext: "MOTIF-R008",
  runtimeMissingAnimationTarget: "MOTIF-R009",
  runtimeInvalidAnimationProperty: "MOTIF-R010",
  runtimeLoopLimit: "MOTIF-R011",
  runtimeListTarget: "MOTIF-R012",
  runtimeListIndex: "MOTIF-R013",
  runtimeDataBudget: "MOTIF-R014",
  runtimeMissingField: "MOTIF-R015",
  runtimeRecordTarget: "MOTIF-R016",
  runtimeInvalidGradientOffset: "MOTIF-R017",
  runtimeInvalidGradientColor: "MOTIF-R018",
  runtimeInvalidGradientCoordinate: "MOTIF-R019",
  runtimeMissingAsset: "MOTIF-R020",
  runtimeBuiltinRange: "MOTIF-R021",
  runtimeInvalidColor: "MOTIF-R022",
} as const;

export type DiagnosticCode = typeof diagnosticCodes[keyof typeof diagnosticCodes];

export function isDiagnosticCode(value: unknown): value is DiagnosticCode {
  return typeof value === "string" &&
    Object.values(diagnosticCodes).some((code) => code === value);
}

export interface Diagnostic {
  code: DiagnosticCode;
  line: number;
  column: number;
  message: string;
  suggestion: string;
}

export class MotifError extends Error {
  constructor(
    message: string,
    readonly line: number,
    readonly column: number,
    readonly suggestion: string,
    readonly code: DiagnosticCode = diagnosticCodes.parseSyntax,
    readonly diagnostics?: Diagnostic[],
  ) {
    super(message);
    this.name = "MotifError";
  }
}

export function errorFromDiagnostics(diagnostics: Diagnostic[]): MotifError {
  const first = diagnostics[0];
  if (!first) {
    return new MotifError("Motif could not compile this program.", 1, 1, "Review the source and try again.");
  }
  return new MotifError(
    first.message,
    first.line,
    first.column,
    first.suggestion,
    first.code,
    diagnostics,
  );
}
