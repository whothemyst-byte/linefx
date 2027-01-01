import type {
  Expression,
  FontStatement,
  FunctionStatement,
  LayoutStatement,
  Program,
  ShapePosition,
  Statement,
} from "./ast.js";
import { assetPathError } from "./assets.js";
import { diagnosticCodes, LineFXError, type Diagnostic, type DiagnosticCode } from "./errors.js";

const namedColors = new Set(
  `aliceblue antiquewhite aqua aquamarine azure beige bisque black blanchedalmond blue blueviolet brown burlywood cadetblue chartreuse chocolate coral cornflowerblue cornsilk crimson cyan darkblue darkcyan darkgoldenrod darkgray darkgreen darkgrey darkkhaki darkmagenta darkolivegreen darkorange darkorchid darkred darksalmon darkseagreen darkslateblue darkslategray darkslategrey darkturquoise darkviolet deeppink deepskyblue dimgray dimgrey dodgerblue firebrick floralwhite forestgreen fuchsia gainsboro ghostwhite gold goldenrod gray green greenyellow grey honeydew hotpink indianred indigo ivory khaki lavender lavenderblush lawngreen lemonchiffon lightblue lightcoral lightcyan lightgoldenrodyellow lightgray lightgreen lightgrey lightpink lightsalmon lightseagreen lightskyblue lightslategray lightslategrey lightsteelblue lightyellow lime limegreen linen magenta maroon mediumaquamarine mediumblue mediumorchid mediumpurple mediumseagreen mediumslateblue mediumspringgreen mediumturquoise mediumvioletred midnightblue mintcream mistyrose moccasin navajowhite navy oldlace olive olivedrab orange orangered orchid palegoldenrod palegreen paleturquoise palevioletred papayawhip peachpuff peru pink plum powderblue purple rebeccapurple red rosybrown royalblue saddlebrown salmon sandybrown seagreen seashell sienna silver skyblue slateblue slategray slategrey snow springgreen steelblue tan teal thistle tomato turquoise violet wheat white whitesmoke yellow yellowgreen transparent`.split(" "),
);
const builtinFonts = new Set(["sans", "serif", "mono"]);

interface BuiltinDefinition {
  min: number;
  max: number;
  usage: string;
  ranges?: Array<{ min: number; max: number }>;
  ordered?: [number, number];
}

const builtins = new Map<string, BuiltinDefinition>([
  ["random", { min: 0, max: 2, usage: "Use random(), random(max), or random(min, max)." }],
  ["noise", { min: 1, max: 2, usage: "Use noise(x) or noise(x, y)." }],
  ["abs", { min: 1, max: 1, usage: "Use abs(value)." }],
  ["min", { min: 2, max: 2, usage: "Use min(a, b)." }],
  ["max", { min: 2, max: 2, usage: "Use max(a, b)." }],
  ["clamp", { min: 3, max: 3, usage: "Use clamp(value, minimum, maximum).", ordered: [1, 2] }],
  ["floor", { min: 1, max: 1, usage: "Use floor(value)." }],
  ["ceil", { min: 1, max: 1, usage: "Use ceil(value)." }],
  ["round", { min: 1, max: 1, usage: "Use round(value)." }],
  ["sqrt", { min: 1, max: 1, usage: "Use sqrt(value).", ranges: [{ min: 0, max: Infinity }] }],
  ["sin", { min: 1, max: 1, usage: "Use sin(degrees)." }],
  ["cos", { min: 1, max: 1, usage: "Use cos(degrees)." }],
  ["lerp", { min: 3, max: 3, usage: "Use lerp(a, b, t).", ranges: [undefined as never, undefined as never, { min: 0, max: 1 }] }],
  ["rgb", { min: 3, max: 3, usage: "Use rgb(r, g, b).", ranges: [{ min: 0, max: 255 }, { min: 0, max: 255 }, { min: 0, max: 255 }] }],
  ["hsl", { min: 3, max: 3, usage: "Use hsl(h, s, l).", ranges: [{ min: 0, max: 360 }, { min: 0, max: 100 }, { min: 0, max: 100 }] }],
  ["mix", { min: 3, max: 3, usage: "Use mix(a, b, t).", ranges: [undefined as never, undefined as never, { min: 0, max: 1 }] }],
  ["lighten", { min: 2, max: 2, usage: "Use lighten(color, amount).", ranges: [undefined as never, { min: 0, max: 1 }] }],
  ["darken", { min: 2, max: 2, usage: "Use darken(color, amount).", ranges: [undefined as never, { min: 0, max: 1 }] }],
]);

export function check(program: Program): Diagnostic[] {
  const diagnostics: Diagnostic[] = [];
  const functions = new Map<string, FunctionStatement>();
  const gradients = new Map<string, Extract<Statement, { kind: "gradient" }>>();
  const layouts = new Map<string, LayoutStatement>();
  const fonts = new Map<string, FontStatement>();
  const shapes = new Map<string, Statement>();
  const components = new Map<string, Extract<Statement, { kind: "component" }>>();
  const placements = new Set<string>();

  const report = (
    node: { line: number; column: number },
    message: string,
    suggestion: string,
    code: DiagnosticCode,
  ): void => {
    diagnostics.push({ ...node, code, message, suggestion });
  };
  const fontKey = (family: string, weight: number): string =>
    `${family.toLowerCase()}:${weight}`;
  const walkDeclarations = (statements: Statement[]): void => {
    for (const statement of statements) {
      if (statement.kind === "layout") {
        if (layouts.has(statement.name)) {
          report(statement, `The layout "${statement.name}" is defined more than once.`,
            "Give each layout a unique name.", diagnosticCodes.duplicateLayout);
        } else {
          layouts.set(statement.name, statement);
        }
      }
      if (statement.kind === "font") {
        const key = fontKey(statement.family, statement.weight);
        if (fonts.has(key)) {
          report(statement, `The font "${statement.family}" at weight ${statement.weight} is registered more than once.`,
            "Keep only one declaration for each family and weight.", diagnosticCodes.duplicateFont);
        } else {
          fonts.set(key, statement);
        }
      }
      if (statement.kind === "function") {
        if (functions.has(statement.name)) {
          report(statement, `The function "${statement.name}" is defined more than once.`, "Give each function a unique name.", diagnosticCodes.duplicateFunction);
        } else {
          functions.set(statement.name, statement);
        }
      }
      if (statement.kind === "component") {
        if (components.has(statement.name)) {
          report(statement, `The component "${statement.name}" is defined more than once.`, "Give each component a unique name.", diagnosticCodes.duplicateComponent);
        } else {
          components.set(statement.name, statement);
        }
      }
      if (statement.kind === "gradient") {
        if (gradients.has(statement.name)) {
          report(statement, `The gradient "${statement.name}" is defined more than once.`, "Give each gradient a unique name.", diagnosticCodes.duplicateGradient);
        } else {
          gradients.set(statement.name, statement);
        }
      }
      if (isShape(statement)) {
        if (shapes.has(statement.name)) {
          report(statement, `The shape "${statement.name}" is defined more than once.`, "Rename one of the shapes.", diagnosticCodes.duplicateShape);
        } else {
          shapes.set(statement.name, statement);
        }
      }
      if (statement.kind === "group") {
        if (shapes.has(statement.name)) {
          report(statement, `The name "${statement.name}" is already used by a shape.`, "Choose a unique group name.", diagnosticCodes.duplicateGroup);
        } else {
          shapes.set(statement.name, statement);
        }
      }
      if (statement.kind === "place") {
        const duplicate = placements.has(statement.name);
        if (duplicate) {
          report(statement, `The placement "${statement.name}" is declared more than once.`, "Give each placement a unique identity.", diagnosticCodes.duplicatePlacement);
        } else {
          placements.add(statement.name);
        }
        if (shapes.has(statement.name)) {
          if (!duplicate) report(statement, `The name "${statement.name}" is already used by a shape or group.`, "Choose a unique placement identity.", diagnosticCodes.duplicateGroup);
        } else {
          shapes.set(statement.name, statement);
        }
      }
      if (statement.kind !== "component") {
        for (const child of nestedStatements(statement)) walkDeclarations(child);
      }
    }
  };
  walkDeclarations(program.statements);

  const canvases = program.statements.filter((statement) => statement.kind === "canvas");
  if (canvases.length === 0) {
    report({ line: 1, column: 1 }, "This program doesn't set up a canvas.", "Add a line such as: canvas 640 640", diagnosticCodes.missingCanvas);
  } else if (canvases.length > 1) {
    for (const extra of canvases.slice(1)) {
      report(extra, "A program can only have one canvas.", "Remove this canvas statement; the first one sets the size.", diagnosticCodes.multipleCanvases);
    }
  }
  if (canvases.length > 0 && program.statements[0] !== canvases[0]) {
    report(canvases[0]!, "The canvas must be the first statement.", "Move the canvas statement to the top of the file.", diagnosticCodes.canvasOrder);
  }
  const containsArtwork = (statement: Statement): boolean =>
    isShape(statement) || statement.kind === "group" ||
    nestedStatements(statement).some((body) => body.some(containsArtwork));
  let shapeSeen = false;
  for (const statement of program.statements) {
    if (statement.kind === "font" && shapeSeen) {
      report(statement, "Font declarations must appear before shapes that use them.",
        "Move the font declaration above the artwork.", diagnosticCodes.invalidFontDeclaration);
    }
    if (statement.kind === "layout" && shapeSeen) {
      report(statement, "Layouts must be declared before shapes that use them.",
        "Move the layout declaration above the first shape or group.", diagnosticCodes.layoutOrder);
    }
    if (containsArtwork(statement)) shapeSeen = true;
  }
  const frameRates = program.statements.filter((statement) => statement.kind === "frameRate");
  if (frameRates.length > 1) {
    for (const extra of frameRates.slice(1)) {
      report(extra, "A program can only have one frame rate.", "Remove this frame rate statement; the first one sets the rate.", diagnosticCodes.multipleFrameRates);
    }
  }
  const firstFrameRate = frameRates[0];
  if (firstFrameRate) {
    const frameRateIndex = program.statements.indexOf(firstFrameRate);
    const canvasFirst = program.statements[0]?.kind === "canvas";
    const priorUsesTime = program.statements.slice(canvasFirst ? 1 : 0, frameRateIndex)
      .some((statement) => usesTimeValue(statement));
    if (!canvasFirst || frameRateIndex < 1 || priorUsesTime) {
      report(firstFrameRate, "The frame rate must appear after canvas and before statements that use time values.", "Put frame rate immediately after canvas, before animations or time/frame expressions.", diagnosticCodes.frameRateOrder);
    }
    if (firstFrameRate.value.kind !== "literal" || typeof firstFrameRate.value.value !== "number" ||
        !Number.isFinite(firstFrameRate.value.value) || firstFrameRate.value.value <= 0) {
      report(firstFrameRate.value, "Frame rate must be a positive finite number.", "Use a positive numeric literal such as frame rate 60.", diagnosticCodes.invalidFrameRate);
    }
  }
  for (const statement of program.statements) {
    if (statement.kind === "canvas") {
      checkPositiveLiteral(statement.width, "Canvas width", report);
      checkPositiveLiteral(statement.height, "Canvas height", report);
    }
  }

  const checkExpression = (
    expression: Expression,
    scope: Set<string>,
    allowColor = false,
    allowTimeFrame = false,
    allowGradient = false,
  ): void => {
    switch (expression.kind) {
      case "literal":
        if (allowColor && typeof expression.value === "string" &&
            !/^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i.test(expression.value)) {
          report(expression, "A quoted color must be a 3- or 6-digit hex value.", 'Use a value such as "#f08" or "#ff0088".', diagnosticCodes.invalidQuotedColor);
        }
        return;
      case "time":
      case "frame":
        return;
      case "input":
        return;
      case "identifier":
        if (allowTimeFrame && (expression.name.toLowerCase() === "time" ||
            expression.name.toLowerCase() === "frame")) return;
        if (scope.has(expression.name)) return;
        if (allowGradient && gradients.has(expression.name)) return;
        if (allowColor && namedColors.has(expression.name.toLowerCase())) return;
        if (allowColor) {
          report(expression, `I don't recognize "${expression.name}" as a named color.`, "Use a standard CSS color name, a hex color, or a variable containing a color.", diagnosticCodes.unknownColor);
          return;
        }
        report(expression, `I can't find a variable named "${expression.name}".`, `Declare it first with "let ${expression.name} be ...", or check the spelling.`, diagnosticCodes.unknownVariable);
        return;
      case "unary":
        checkExpression(expression.operand, scope, allowColor, allowTimeFrame, allowGradient);
        return;
      case "binary":
        checkExpression(expression.left, scope, allowColor, allowTimeFrame, allowGradient);
        checkExpression(expression.right, scope, allowColor, allowTimeFrame, allowGradient);
        return;
      case "call": {
        const builtin = builtins.get(expression.name.toLowerCase());
        const fn = functions.get(expression.name);
        if (!builtin && !fn) {
          report(expression, `I can't find a function named "${expression.name}".`, "Define the function first, or use a documented standard-library function.", diagnosticCodes.unknownFunction);
        } else if (builtin && (expression.arguments.length < builtin.min || expression.arguments.length > builtin.max)) {
          report(expression, `"${expression.name}" got the wrong number of arguments.`, builtin.usage, diagnosticCodes.builtinArity);
        } else if (fn && expression.arguments.length !== fn.parameters.length) {
          report(expression, `"${expression.name}" expects ${fn.parameters.length} argument${fn.parameters.length === 1 ? "" : "s"}, but got ${expression.arguments.length}.`, `Pass ${fn.parameters.length} value${fn.parameters.length === 1 ? "" : "s"} when calling "${expression.name}".`, diagnosticCodes.functionArity);
        }
        for (let index = 0; index < expression.arguments.length; index++) {
          const argument = expression.arguments[index]!;
          const range = builtin?.ranges?.[index];
          if (range && argument.kind === "literal" && typeof argument.value === "number" &&
              (argument.value < range.min || argument.value > range.max)) {
            report(argument, `"${expression.name}" argument ${index + 1} is outside its supported range.`, `Use a finite number from ${range.min} to ${range.max}.`, diagnosticCodes.invalidValue);
          }
          if (range && argument.kind === "unary" && argument.operand.kind === "literal" &&
              typeof argument.operand.value === "number") {
            const value = argument.operator === "-" ? -argument.operand.value : argument.operand.value;
            if (value < range.min || value > range.max) {
              report(argument, `"${expression.name}" argument ${index + 1} is outside its supported range.`, `Use a finite number from ${range.min} to ${range.max}.`, diagnosticCodes.invalidValue);
            }
          }
          if (builtin?.ordered && index === builtin.ordered[1]) {
            const minimum = expression.arguments[builtin.ordered[0]!]!;
            const maximum = argument;
            const staticMinimum = minimum.kind === "literal" && typeof minimum.value === "number" ? minimum.value
              : minimum.kind === "unary" && minimum.operand.kind === "literal" && typeof minimum.operand.value === "number"
                ? (minimum.operator === "-" ? -minimum.operand.value : minimum.operand.value) : undefined;
            const staticMaximum = maximum.kind === "literal" && typeof maximum.value === "number" ? maximum.value
              : maximum.kind === "unary" && maximum.operand.kind === "literal" && typeof maximum.operand.value === "number"
                ? (maximum.operator === "-" ? -maximum.operand.value : maximum.operand.value) : undefined;
            if (staticMinimum !== undefined && staticMaximum !== undefined && staticMinimum > staticMaximum) {
              report(argument, `"${expression.name}" minimum is greater than its maximum.`, "Use a minimum that is no greater than the maximum.", diagnosticCodes.invalidValue);
            }
          }
          const colorBuiltin = ["mix", "lighten", "darken"].includes(expression.name.toLowerCase());
          if (colorBuiltin && argument.kind === "identifier" && namedColors.has(argument.name.toLowerCase())) continue;
          checkExpression(argument, scope, allowColor, allowTimeFrame, allowGradient);
        }
        return;
      }
      case "list":
        for (const element of expression.elements) {
          if (element.kind === "identifier" && namedColors.has(element.name.toLowerCase())) continue;
          checkExpression(element, scope, allowColor, allowTimeFrame, allowGradient);
        }
        return;
      case "index":
        checkExpression(expression.target, scope, allowColor, allowTimeFrame, allowGradient);
        checkExpression(expression.index, scope, allowColor, allowTimeFrame, allowGradient);
        return;
      case "record":
        for (const field of expression.fields) {
          if (field.value.kind === "identifier" && namedColors.has(field.value.name.toLowerCase())) continue;
          checkExpression(field.value, scope, allowColor, allowTimeFrame, allowGradient);
        }
        return;
      case "field":
        checkExpression(expression.target, scope, allowColor, allowTimeFrame, allowGradient);
        return;
    }
  };

  const checkPosition = (position: ShapePosition, scope: Set<string>): void => {
    if (position.kind === "coordinates") {
      checkExpression(position.x, scope);
      checkExpression(position.y, scope);
    }
  };
  const checkLayoutReference = (node: { line: number; column: number; layout?: string }): void => {
    if (node.layout && !layouts.has(node.layout)) {
      report(node, `I can't find a layout named "${node.layout}".`,
        "Declare the layout before using it, or check its spelling.", diagnosticCodes.unknownLayout);
    }
  };
  const checkFontWeight = (expression: Expression | undefined, node: { line: number; column: number }): number | undefined => {
    if (!expression) return 400;
    if (expression.kind !== "literal" || typeof expression.value !== "number" ||
        !Number.isInteger(expression.value) || expression.value < 100 ||
        expression.value > 900 || expression.value % 100 !== 0) {
      report(expression ?? node, "Font weight must be a static number from 100 to 900 in increments of 100.",
        "Use a numeric weight such as 400 or 700.", diagnosticCodes.invalidFontWeight);
      return undefined;
    }
    return expression.value;
  };
  const checkStyle = (
    style: { color?: Expression; strokeColor?: Expression; strokeWidth?: Expression; opacity?: Expression },
    scope: Set<string>,
  ): void => {
    if (style.color) checkExpression(style.color, scope, true, false, true);
    if (style.strokeColor) checkExpression(style.strokeColor, scope, true, false, true);
    if (style.strokeWidth) checkExpression(style.strokeWidth, scope);
    if (style.opacity) checkExpression(style.opacity, scope);
  };

  const checkStatements = (
    statements: Statement[],
    parentScope: Set<string>,
    inFunction: boolean,
    shapeTargets = shapes,
    inComponentBody = false,
  ): void => {
    const scope = new Set(parentScope);
    const declaredHere = new Set<string>();
    for (const statement of statements) {
      switch (statement.kind) {
        case "canvas":
          checkExpression(statement.width, scope);
          checkExpression(statement.height, scope);
          break;
        case "layout":
          if (statements !== program.statements) {
            report(statement, "Layouts can only be declared at the top level.",
              "Move this layout declaration below canvas and above the shapes that use it.", diagnosticCodes.layoutOrder);
          }
          checkPosition(statement.position, scope);
          checkExpression(statement.width, scope);
          checkExpression(statement.height, scope);
          checkPositiveLiteral(statement.width, "Layout width", report);
          checkPositiveLiteral(statement.height, "Layout height", report);
          break;
        case "font":
          if (statements !== program.statements) {
            report(statement, "Fonts can only be registered at the top level.",
              "Move this font declaration to the top level.", diagnosticCodes.invalidFontDeclaration);
          }
          if (!statement.family.trim() || builtinFonts.has(statement.family.toLowerCase())) {
            report(statement, "A custom font needs a non-empty family name that isn't a built-in font name.",
              'Use a name such as "Brand Sans".', diagnosticCodes.invalidFontDeclaration);
          }
          if (!Number.isInteger(statement.weight) || statement.weight < 100 ||
              statement.weight > 900 || statement.weight % 100 !== 0) {
            report(statement, "Font weight must be from 100 to 900 in increments of 100.",
              "Use a numeric weight such as 400 or 700.", diagnosticCodes.invalidFontWeight);
          }
          {
            const pathError = assetPathError(statement.source);
            if (pathError === "remote") {
              report(statement, "Remote font URLs aren't supported.",
                "Use a relative local WOFF2, TTF, or OTF path.", diagnosticCodes.remoteAsset);
            } else if (pathError === "escape") {
              report(statement, "This font path escapes the project root.",
                "Use a relative path such as fonts/brand.woff2.", diagnosticCodes.assetEscape);
            }
          }
          if (!/\.(?:woff2|ttf|otf)$/i.test(statement.source)) {
            report(statement, "Only WOFF2, TTF, and OTF font files are supported.",
              "Use a local .woff2, .ttf, or .otf file.", diagnosticCodes.unsupportedFont);
          }
          break;
        case "gradient":
          break;
        case "frameRate":
          if (statements !== program.statements) {
            report(statement, "Frame rate can only be declared at the top level.", "Move frame rate after canvas and before statements that use time values.", diagnosticCodes.frameRateOrder);
          }
          break;
        case "duration":
        case "clip":
        case "audio":
        case "transition":
          break;
        case "scene":
          if (statements !== program.statements) {
            report(statement, "Scenes can only be declared at the top level.",
              "Move this scene block below the canvas declaration.", diagnosticCodes.invalidTimeline);
          }
          checkStatements(statement.body, scope, inFunction, shapeTargets, inComponentBody);
          break;
        case "background":
          checkExpression(statement.color, scope, true);
          break;
        case "seed":
          checkExpression(statement.value, scope);
          break;
        case "let":
          if (statement.name.toLowerCase() === "time" || statement.name.toLowerCase() === "frame") {
            report(statement, `The name "${statement.name}" is read-only.`, "Use a different variable name; time and frame are built-in read-only values.", diagnosticCodes.readOnlyTimeFrame);
          }
          if (!(statement.value.kind === "identifier" &&
              namedColors.has(statement.value.name.toLowerCase()))) {
            checkExpression(statement.value, scope);
          }
          if (declaredHere.has(statement.name)) {
            report(statement, `The variable "${statement.name}" is already declared in this block.`, "Use a different name or update it with set.", diagnosticCodes.duplicateVariable);
          }
          scope.add(statement.name);
          declaredHere.add(statement.name);
          break;
        case "set":
          if (statement.name.toLowerCase() === "time" || statement.name.toLowerCase() === "frame") {
            report(statement, `The name "${statement.name}" is read-only.`, "Use a different variable name; time and frame cannot be assigned.", diagnosticCodes.readOnlyTimeFrame);
          } else if (!scope.has(statement.name)) {
            report(statement, `I can't set "${statement.name}" because it hasn't been declared.`, `Declare it first with "let ${statement.name} be ...".`, diagnosticCodes.undeclaredAssignment);
          }
          checkExpression(statement.value, scope);
          break;
        case "setIndex":
          if (statement.name.toLowerCase() === "time" || statement.name.toLowerCase() === "frame") {
            report(statement, `The name "${statement.name}" is read-only.`, "Use a different variable name; time and frame cannot be assigned.", diagnosticCodes.readOnlyTimeFrame);
          } else if (!scope.has(statement.name)) {
            report(statement, `I can't set "${statement.name}" because it hasn't been declared.`, `Declare it first with "let ${statement.name} be ...".`, diagnosticCodes.undeclaredAssignment);
          }
          checkExpression(statement.index, scope);
          if (!(statement.value.kind === "identifier" &&
              namedColors.has(statement.value.name.toLowerCase()))) {
            checkExpression(statement.value, scope);
          }
          break;
        case "setField":
          if (statement.name.toLowerCase() === "time" || statement.name.toLowerCase() === "frame") {
            report(statement, `The name "${statement.name}" is read-only.`, "Use a different variable name; time and frame cannot be assigned.", diagnosticCodes.readOnlyTimeFrame);
          } else if (!scope.has(statement.name)) {
            report(statement, `I can't set "${statement.name}" because it hasn't been declared.`, `Declare it first with "let ${statement.name} be ...".`, diagnosticCodes.undeclaredAssignment);
          }
          if (!(statement.value.kind === "identifier" &&
              namedColors.has(statement.value.name.toLowerCase()))) {
            checkExpression(statement.value, scope);
          }
          break;
        case "add":
          if (statement.name.toLowerCase() === "time" || statement.name.toLowerCase() === "frame") {
            report(statement, `The name "${statement.name}" is read-only.`, "Use a different variable name; time and frame cannot be assigned.", diagnosticCodes.readOnlyTimeFrame);
          }
          if (!(statement.value.kind === "identifier" &&
              namedColors.has(statement.value.name.toLowerCase()))) {
            checkExpression(statement.value, scope);
          } else if (!scope.has(statement.name)) {
            report(statement, `I can't add to "${statement.name}" because it hasn't been declared.`, `Declare it first with "let ${statement.name} be ...".`, diagnosticCodes.undeclaredAssignment);
          }
          break;
        case "circle":
          checkLayoutReference(statement);
          checkPosition(statement.position, scope);
          checkExpression(statement.size, scope);
          checkStyle(statement.style, scope);
          break;
        case "rect":
          checkLayoutReference(statement);
          checkPosition(statement.position, scope);
          checkExpression(statement.width, scope);
          checkExpression(statement.height, scope);
          checkStyle(statement.style, scope);
          break;
        case "line":
          checkLayoutReference(statement);
          checkPosition(statement.from, scope);
          checkPosition(statement.to, scope);
          checkStyle(statement.style, scope);
          break;
        case "polygon":
          checkLayoutReference(statement);
          checkPosition(statement.position, scope);
          for (const [x, y] of statement.points) {
            checkExpression(x, scope);
            checkExpression(y, scope);
          }
          checkStyle(statement.style, scope);
          break;
        case "path":
          checkLayoutReference(statement);
          checkPosition(statement.position, scope);
          for (const command of statement.commands) {
            if (command.kind === "move" || command.kind === "line") {
              checkExpression(command.x, scope);
              checkExpression(command.y, scope);
            } else if (command.kind === "quadratic") {
              checkExpression(command.cx, scope);
              checkExpression(command.cy, scope);
              checkExpression(command.x, scope);
              checkExpression(command.y, scope);
            } else if (command.kind === "cubic") {
              checkExpression(command.c1x, scope);
              checkExpression(command.c1y, scope);
              checkExpression(command.c2x, scope);
              checkExpression(command.c2y, scope);
              checkExpression(command.x, scope);
              checkExpression(command.y, scope);
            }
          }
          checkStyle(statement.style, scope);
          break;
        case "text": {
          checkLayoutReference(statement);
          checkPosition(statement.position, scope);
          checkExpression(statement.size, scope);
          const captionStart = statement.from ? literalTime(statement.from) : undefined;
          const captionEnd = statement.to ? literalTime(statement.to) : undefined;
          if (statement.from && captionStart === undefined) {
            report(statement.from, "Caption start must be a static time literal.",
              "Use a value such as from 2s.", diagnosticCodes.invalidTimeline);
          }
          if (statement.to && captionEnd === undefined) {
            report(statement.to, "Caption end must be a static time literal.",
              "Use a value such as to 4s.", diagnosticCodes.invalidTimeline);
          }
          if (statement.from && statement.to && captionStart !== undefined &&
              captionEnd !== undefined && captionEnd <= captionStart) {
            report(statement.to, "Caption end must be later than its start.",
              "Set the end time after the start time.", diagnosticCodes.invalidTimeline);
          }
          checkStyle(statement.style, scope);
          const fontWeight = checkFontWeight(statement.style.fontWeight, statement);
          const fontFamily = statement.style.fontFamily ?? "sans";
          if (!builtinFonts.has(fontFamily.toLowerCase()) && fontWeight !== undefined &&
              !fonts.has(fontKey(fontFamily, fontWeight))) {
            report(statement, `Font family "${fontFamily}" isn't registered at weight ${fontWeight}.`,
              `Register that family and weight with a local font declaration, or use sans, serif, or mono.`,
              diagnosticCodes.unknownFontFamily);
          }
          break;
        }
        case "image":
          checkLayoutReference(statement);
          {
            const pathError = assetPathError(statement.source);
            if (pathError === "remote") {
              report(statement, "Remote image URLs aren't supported.", "Use a relative raster asset path beneath the project root.", diagnosticCodes.remoteAsset);
            } else if (pathError === "escape") {
              report(statement, "This image path escapes the project root.", "Use a relative path such as assets/poster.webp.", diagnosticCodes.assetEscape);
            }
          }
          checkPosition(statement.position, scope);
          checkExpression(statement.width, scope);
          checkExpression(statement.height, scope);
          break;
        case "move":
          checkShape(statement, statement.name, shapeTargets, report);
          checkExpression(statement.x!, scope);
          checkExpression(statement.y!, scope);
          break;
        case "rotate":
        case "scale":
          checkShape(statement, statement.name, shapeTargets, report);
          checkExpression(statement.value!, scope);
          break;
        case "animate":
          if (statement.name) checkShape(statement, statement.name, shapeTargets, report);
          checkExpression(statement.value, scope, false, true);
          checkExpression(statement.duration, scope, false, true);
          if (statement.delay) checkExpression(statement.delay, scope, false, true);
          checkPositiveLiteral(statement.duration, "Animation duration", report, true);
          if (statement.delay) checkPositiveLiteral(statement.delay, "Animation delay", report, true);
          break;
        case "sequence":
        case "parallel":
        case "group":
          checkStatements(statement.body, scope, inFunction, shapeTargets, inComponentBody);
          break;
        case "loop":
        case "repeat":
          if (statement.kind === "loop" && statement.count) {
            checkExpression(statement.count, scope);
            checkPositiveLiteral(statement.count, "Loop count", report, true);
          } else if (statement.kind === "repeat") {
            checkExpression(statement.count, scope);
            checkPositiveLiteral(statement.count, "Repeat count", report, true);
          }
          checkStatements(statement.body, scope, inFunction, shapeTargets, inComponentBody);
          break;
        case "if":
          checkExpression(statement.condition, scope);
          checkStatements(statement.consequent, scope, inFunction, shapeTargets, inComponentBody);
          checkStatements(statement.alternate, scope, inFunction, shapeTargets, inComponentBody);
          break;
        case "for": {
          checkExpression(statement.start, scope);
          checkExpression(statement.end, scope);
          checkExpression(statement.step, scope);
          if (statement.step.kind === "literal" && statement.step.value === 0) {
            report(statement.step, "A for-loop step can't be zero.", "Use a positive or negative step so the loop can advance.", diagnosticCodes.invalidValue);
          }
          const loopScope = new Set(scope);
          if (statement.name.toLowerCase() === "time" || statement.name.toLowerCase() === "frame") {
            report(statement, `The loop variable "${statement.name}" is read-only.`, "Use a different loop variable name; time and frame are built-in read-only values.", diagnosticCodes.readOnlyTimeFrame);
          }
          loopScope.add(statement.name);
          checkStatements(statement.body, loopScope, inFunction, shapeTargets, inComponentBody);
          break;
        }
        case "function": {
          const parameterScope = new Set<string>();
          for (const parameter of statement.parameters) {
            if (parameter.toLowerCase() === "time" || parameter.toLowerCase() === "frame") {
              report(statement, `The parameter "${parameter}" is read-only.`, "Use a different parameter name; time and frame are built-in read-only values.", diagnosticCodes.readOnlyTimeFrame);
            }
            if (parameterScope.has(parameter)) {
              report(statement, `The parameter "${parameter}" is listed more than once.`, "Give each parameter a unique name.", diagnosticCodes.duplicateParameter);
            }
            parameterScope.add(parameter);
          }
          checkStatements(statement.body, parameterScope, true, shapeTargets, inComponentBody);
          break;
        }
        case "call": {
          const fn = functions.get(statement.name);
          if (!fn) {
            report(statement, `I can't find a function named "${statement.name}".`, "Define this function before calling it.", diagnosticCodes.unknownFunction);
          } else if (statement.arguments.length !== fn.parameters.length) {
            report(statement, `"${statement.name}" expects ${fn.parameters.length} argument${fn.parameters.length === 1 ? "" : "s"}, but got ${statement.arguments.length}.`, `Pass ${fn.parameters.length} value${fn.parameters.length === 1 ? "" : "s"} when calling "${statement.name}".`, diagnosticCodes.functionArity);
          }
          for (const argument of statement.arguments) {
            if (argument.kind === "identifier" && namedColors.has(argument.name.toLowerCase())) continue;
            checkExpression(argument, scope);
          }
          break;
        }
        case "return":
          if (!inFunction) {
            report(statement, "Return can only be used inside a function.", "Move this return into a function, or remove it.", diagnosticCodes.returnOutsideFunction);
          }
          if (statement.value) checkExpression(statement.value, scope);
          break;
        case "component":
          if (inComponentBody) {
            report(statement, "A component definition can't be nested inside a component.", "Define components at the top level.", diagnosticCodes.invalidComponentBody);
          }
          break;
        case "place": {
          if (inComponentBody) {
            report(statement, "A component body can't place another component.", "Use shapes, groups, transforms, animations, and ordinary statements in the component body.", diagnosticCodes.invalidComponentBody);
            break;
          }
          const component = components.get(statement.component);
          if (!component) {
            report(statement, `I can't find a component named "${statement.component}".`, "Define the component first.", diagnosticCodes.unknownComponent);
          } else if (statement.arguments.length !== component.parameters.length) {
            report(statement, `"${statement.component}" expects ${component.parameters.length} argument${component.parameters.length === 1 ? "" : "s"}, but got ${statement.arguments.length}.`, `Pass ${component.parameters.length} value${component.parameters.length === 1 ? "" : "s"} when placing "${statement.component}".`, diagnosticCodes.componentArity);
          }
          for (const argument of statement.arguments) {
            if (argument.kind === "identifier" && namedColors.has(argument.name.toLowerCase())) continue;
            checkExpression(argument, scope);
          }
          checkExpression(statement.x, scope);
          checkExpression(statement.y, scope);
          break;
        }
      }
    }
  };

  const topScope = new Set<string>();
  for (const statement of program.statements) {
    if (statement.kind === "let") topScope.add(statement.name);
  }
  const checkNormalized = (expression: Expression, label: string): void => {
    checkExpression(expression, topScope);
    if (expression.kind === "literal" && (typeof expression.value !== "number" ||
        !Number.isFinite(expression.value) || expression.value < 0 || expression.value > 1)) {
      report(expression, `${label} must be a finite number from 0 to 1.`, "Use a normalized value from 0 to 1.", diagnosticCodes.invalidGradientCoordinate);
    }
  };
  for (const statement of program.statements) {
    if (statement.kind === "gradient") {
      if (statement.type === "linear") {
        checkNormalized(statement.from!.x, "Gradient X coordinate");
        checkNormalized(statement.from!.y, "Gradient Y coordinate");
        checkNormalized(statement.to!.x, "Gradient X coordinate");
        checkNormalized(statement.to!.y, "Gradient Y coordinate");
      } else {
        checkNormalized(statement.at!.x, "Gradient X coordinate");
        checkNormalized(statement.at!.y, "Gradient Y coordinate");
        checkNormalized(statement.radius!, "Gradient radius");
      }
      const scope = new Set(topScope);
      for (const stop of statement.stops) {
        checkExpression(stop.offset, scope);
        if (stop.offset.kind === "literal" && (typeof stop.offset.value !== "number" ||
            !Number.isFinite(stop.offset.value) || stop.offset.value < 0 || stop.offset.value > 1)) {
          report(stop.offset, "A gradient stop offset must be a finite number from 0 to 1.", "Use an offset such as 0, 0.5, or 1.", diagnosticCodes.invalidGradientOffset);
        }
        if (stop.color.kind === "literal" && (typeof stop.color.value !== "string" ||
            !/^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i.test(stop.color.value))) {
          report(stop.color, "A gradient stop color must be a named color or a 3- or 6-digit hex value.", "Use a named color or a quoted hex value.", diagnosticCodes.invalidGradientColor);
        } else if (stop.color.kind === "identifier" && !scope.has(stop.color.name) &&
            !namedColors.has(stop.color.name.toLowerCase())) {
          report(stop.color, `I don't recognize "${stop.color.name}" as a gradient stop color.`, "Use a standard CSS color name, a hex color, or a variable containing a color.", diagnosticCodes.invalidGradientColor);
        } else {
          checkExpression(stop.color, scope, true);
        }
      }
    }
  }
  checkStatements(program.statements, topScope, false);
  checkTimeline(program, report);
  for (const component of components.values()) {
    const parameterNames = new Set<string>();
    for (const parameter of component.parameters) {
      if (parameter.toLowerCase() === "time" || parameter.toLowerCase() === "frame") {
        report(component, `The parameter "${parameter}" is read-only.`, "Use a different parameter name; time and frame are built-in read-only values.", diagnosticCodes.readOnlyTimeFrame);
      }
      if (parameterNames.has(parameter)) {
        report(component, `The parameter "${parameter}" is listed more than once.`, "Give each component parameter a unique name.", diagnosticCodes.duplicateParameter);
      }
      parameterNames.add(parameter);
    }
    const localShapes = new Map<string, Statement>();
    const walkComponentDeclarations = (statements: Statement[]): void => {
      for (const statement of statements) {
        if (isShape(statement)) {
          if (localShapes.has(statement.name)) {
            report(statement, `The shape "${statement.name}" is defined more than once.`, "Rename one of the local shapes.", diagnosticCodes.duplicateShape);
          } else {
            localShapes.set(statement.name, statement);
          }
        }
        if (statement.kind === "group") {
          if (localShapes.has(statement.name)) {
            report(statement, `The name "${statement.name}" is already used by a shape.`, "Choose a unique local group name.", diagnosticCodes.duplicateGroup);
          } else {
            localShapes.set(statement.name, statement);
          }
        }
        if (statement.kind === "component" || statement.kind === "place") {
          report(statement, "A component body can't define or place another component.", "Use shapes, groups, transforms, animations, and ordinary statements in the component body.", diagnosticCodes.invalidComponentBody);
        }
        for (const child of nestedStatements(statement)) walkComponentDeclarations(child);
      }
    };
    walkComponentDeclarations(component.body);
    const parameterScope = new Set(component.parameters);
    checkStatements(component.body, parameterScope, false, localShapes, true);
  }
  return diagnostics;
}

export function validate(program: Program): void {
  const [diagnostic] = check(program);
  if (diagnostic) {
    throw new LineFXError(diagnostic.message, diagnostic.line, diagnostic.column, diagnostic.suggestion, diagnostic.code);
  }
}

function isShape(statement: Statement): statement is Extract<Statement, { kind: "circle" | "rect" | "line" | "polygon" | "path" | "text" | "image" }> {
  return ["circle", "rect", "line", "polygon", "path", "text", "image"].includes(statement.kind);
}

function nestedStatements(statement: Statement): Statement[][] {
  switch (statement.kind) {
    case "sequence":
    case "parallel":
    case "loop":
    case "group":
    case "scene":
    case "repeat":
    case "function":
    case "for":
    case "component":
      return [statement.body];
    case "if":
      return [statement.consequent, statement.alternate];
    default:
      return [];
  }
}

function checkTimeline(
  program: Program,
  report: (node: { line: number; column: number }, message: string, suggestion: string, code: DiagnosticCode) => void,
): void {
  const top = program.statements;
  const durations = top.filter((statement) => statement.kind === "duration");
  if (durations.length > 1) {
    for (const extra of durations.slice(1)) {
      report(extra, "A project can declare its output duration only once.",
        "Keep one duration statement near the canvas declaration.", diagnosticCodes.invalidTimeline);
    }
  }
  const outputDuration = durations[0] ? literalTime(durations[0].value) : undefined;
  if (durations[0] && (outputDuration === undefined || outputDuration <= 0)) {
    report(durations[0], "Output duration must be a positive static time.",
      "Use a time literal such as duration 8s.", diagnosticCodes.invalidTimeline);
  }

  const scenes = top.filter((statement) => statement.kind === "scene");
  const sceneIndices = new Map<string, number>();
  const sceneDurations: number[] = [];
  const clipNames = new Set<string>();
  const audioNames = new Set<string>();
  for (const [index, scene] of scenes.entries()) {
    if (sceneIndices.has(scene.name)) {
      report(scene, `The scene "${scene.name}" is declared more than once.`,
        "Give each scene a unique name.", diagnosticCodes.duplicateScene);
    } else {
      sceneIndices.set(scene.name, index);
    }
    const sceneDuration = literalTime(scene.duration);
    sceneDurations[index] = sceneDuration ?? 0;
    if (sceneDuration === undefined || sceneDuration <= 0) {
      report(scene.duration, "Scene duration must be a positive static time.",
        "Use a time literal such as scene opening for 3s.", diagnosticCodes.invalidTimeline);
    }
    for (const item of scene.body) {
      if (item.kind === "clip") {
        if (clipNames.has(item.name)) {
          report(item, `The clip "${item.name}" is declared more than once.`,
            "Give each clip a unique name.", diagnosticCodes.invalidMedia);
        }
        clipNames.add(item.name);
        validateMediaSource(item.source, "video", item, report);
        const from = literalTime(item.trimStart);
        const to = literalTime(item.trimEnd);
        if (from === undefined || to === undefined || from < 0 || to <= from) {
          report(item, "A video trim must use a non-negative start and a later static end time.",
            'Write trim 1s to 4s with the end greater than the start.', diagnosticCodes.invalidTimeline);
        }
        if (item.volume) {
          const volume = literalTime(item.volume);
          if (volume === undefined || volume < 0 || volume > 1) {
            report(item.volume, "Clip volume must be a static value from 0 to 1.",
              "Use a linear gain such as volume 0.5.", diagnosticCodes.invalidTimeline);
          }
        }
      } else if (item.kind === "audio") {
        report(item, "Audio tracks can only be declared at the top level.",
          "Move the audio statement outside the scene block.", diagnosticCodes.invalidTimeline);
      } else if (containsMedia(item)) {
        report(item, "Media statements can't be nested inside scene artwork blocks.",
          "Place clips directly inside the scene and audio tracks at the top level.", diagnosticCodes.invalidTimeline);
      }
    }
  }
  for (const statement of top) {
    if (statement.kind === "clip") {
      report(statement, "A video clip must be inside a scene.",
        "Move it into a scene block.", diagnosticCodes.invalidTimeline);
    }
    if (statement.kind === "audio") {
      if (audioNames.has(statement.name)) {
        report(statement, `The audio track "${statement.name}" is declared more than once.`,
          "Give each audio track a unique name.", diagnosticCodes.invalidMedia);
      }
      audioNames.add(statement.name);
      validateMediaSource(statement.source, "audio", statement, report);
      const start = literalTime(statement.at);
      const volume = literalTime(statement.volume);
      const trimStart = statement.trimStart ? literalTime(statement.trimStart) : undefined;
      const trimEnd = statement.trimEnd ? literalTime(statement.trimEnd) : undefined;
      if (start === undefined || start < 0) {
        report(statement.at, "Audio start must be a non-negative static time.",
          "Use a time literal such as at 0s.", diagnosticCodes.invalidTimeline);
      }
      if (volume === undefined || volume < 0 || volume > 1) {
        report(statement.volume, "Audio volume must be a static value from 0 to 1.",
          "Use a linear gain such as volume 0.3.", diagnosticCodes.invalidTimeline);
      }
      if (statement.trimStart && (trimStart === undefined || trimEnd === undefined ||
          trimStart < 0 || trimEnd <= trimStart)) {
        report(statement, "An audio trim must use a non-negative start and a later static end time.",
          "Write trim 1s to 4s with the end greater than the start.", diagnosticCodes.invalidTimeline);
      }
    }
  }

  const transitions = top.filter((statement) => statement.kind === "transition");
  const transitionByPair = new Map<string, number>();
  for (const transition of transitions) {
    const from = sceneIndices.get(transition.from);
    const to = sceneIndices.get(transition.to);
    const duration = literalTime(transition.duration);
    if (from === undefined || to === undefined) {
      report(transition, "A transition refers to an unknown scene.",
        "Use the names of two scenes declared in this file.", diagnosticCodes.unknownScene);
      continue;
    }
    if (to !== from + 1 || duration === undefined || duration <= 0 ||
        duration > sceneDurations[from]! || duration > sceneDurations[to]!) {
      report(transition, "A fade must connect adjacent scenes and fit within both scene durations.",
        "Place the transition between neighboring scenes and choose a positive duration no longer than either scene.", diagnosticCodes.invalidTransition);
      continue;
    }
    const key = `${from}:${to}`;
    if (transitionByPair.has(key)) {
      report(transition, "Only one transition is allowed between a pair of scenes.",
        "Keep a single fade declaration for these adjacent scenes.", diagnosticCodes.invalidTransition);
    } else {
      transitionByPair.set(key, duration);
    }
  }
  if ((scenes.length > 0 || top.some((statement) => statement.kind === "audio")) &&
      scenes.length === 0 && outputDuration === undefined) {
    report(top.find((statement) => statement.kind === "audio")!,
      "Audio-only projects need an explicit output duration.",
      "Add a duration statement, for example duration 8s.", diagnosticCodes.invalidTimeline);
  }
  if (outputDuration !== undefined && scenes.length > 0) {
    let derivedDuration = sceneDurations.reduce((total, value) => total + value, 0);
    for (const duration of transitionByPair.values()) derivedDuration -= duration;
    if (outputDuration < derivedDuration) {
      report(durations[0]!, "Output duration is shorter than the scene timeline.",
        "Increase duration or shorten the scenes and transitions.", diagnosticCodes.invalidTimeline);
    }
  }

  function containsMedia(statement: Statement): boolean {
    if (statement.kind === "clip" || statement.kind === "audio") return true;
    return nestedStatements(statement).some((body) => body.some(containsMedia));
  }
}

function literalTime(expression: Expression): number | undefined {
  if ((expression.kind === "literal" || expression.kind === "time") &&
      typeof expression.value === "number" && Number.isFinite(expression.value)) {
    return expression.value;
  }
  return undefined;
}

function validateMediaSource(
  source: string,
  kind: "video" | "audio",
  node: { line: number; column: number },
  report: (node: { line: number; column: number }, message: string, suggestion: string, code: DiagnosticCode) => void,
): void {
  const pathError = assetPathError(source);
  if (pathError === "remote") {
    report(node, `Remote ${kind} URLs aren't supported.`,
      `Use a local ${kind} file beneath the project root.`, diagnosticCodes.remoteAsset);
  } else if (pathError === "escape") {
    report(node, `This ${kind} path escapes the project root.`,
      `Use a relative path such as media/${kind === "video" ? "shot.mp4" : "score.wav"}.`, diagnosticCodes.assetEscape);
  }
  const extensions = kind === "video" ? /\.(?:mp4|mov|m4v|mkv|webm)$/i : /\.(?:wav|mp3|m4a|aac|ogg|flac|mp4)$/i;
  if (!extensions.test(source)) {
    report(node, `This ${kind} file extension isn't supported.`,
      kind === "video"
        ? "Use a local MP4, MOV, M4V, MKV, or WebM file."
        : "Use a local WAV, MP3, M4A, AAC, OGG, FLAC, or MP4 file.",
      diagnosticCodes.invalidMedia);
  }
}

function checkShape(
  statement: Statement,
  name: string,
  shapes: Map<string, Statement>,
  report: (node: { line: number; column: number }, message: string, suggestion: string, code: DiagnosticCode) => void,
): void {
  if (!shapes.has(name)) {
    report(statement, `I can't find a shape or group named "${name}".`, "Check the name, or declare the shape before transforming or animating it.", diagnosticCodes.unknownShape);
  }
}

function checkPositiveLiteral(
  expression: Expression,
  label: string,
  report: (node: { line: number; column: number }, message: string, suggestion: string, code: DiagnosticCode) => void,
  allowZero = false,
): void {
  if ((expression.kind !== "literal" && expression.kind !== "time" && expression.kind !== "frame") ||
      typeof expression.value !== "number") return;
  if (expression.value < 0 || (!allowZero && expression.value === 0)) {
    report(expression, `${label} must be ${allowZero ? "zero or greater" : "greater than zero"}.`, "Use a non-negative value.", diagnosticCodes.invalidValue);
  }
}

function usesTimeValue(value: unknown): boolean {
  if (Array.isArray(value)) return value.some((item) => usesTimeValue(item));
  if (!value || typeof value !== "object") return false;
  const record = value as Record<string, unknown>;
  if ((record.kind === "time" || record.kind === "frame") ||
      (record.kind === "identifier" && typeof record.name === "string" &&
        ["time", "frame"].includes(record.name.toLowerCase()))) return true;
  return Object.values(record).some((item) => usesTimeValue(item));
}
