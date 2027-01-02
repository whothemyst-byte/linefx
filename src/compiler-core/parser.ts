import type {
  AnimateStatement,
  AudioStatement,
  ClipStatement,
  ComponentStatement,
  DurationStatement,
  Expression,
  FontStatement,
  FunctionStatement,
  LayoutStatement,
  PlaceStatement,
  Position,
  Program,
  PathStatement,
  SceneStatement,
  ShapePosition,
  ShapeStyle,
  Statement,
  TransitionStatement,
} from "./ast.js";
import { diagnosticCodes, LineFXError, type Diagnostic } from "./errors.js";
import { lex, type Token } from "./lexer.js";

const binaryPrecedence: Record<string, number> = {
  or: 1,
  and: 2,
  "==": 3,
  "!=": 3,
  "<": 3,
  "<=": 3,
  ">": 3,
  ">=": 3,
  "+": 4,
  "-": 4,
  "*": 5,
  "/": 5,
  "%": 5,
};

const animationProperties = new Set([
  "x", "y", "size", "width", "height", "opacity", "rotation", "scale",
]);

const canvasPresets: Record<string, [number, number]> = {
  square: [1080, 1080],
  portrait: [1080, 1350],
  story: [1080, 1920],
  landscape: [1920, 1080],
};

export class Parser {
  private readonly tokens: Token[];
  private current = 0;
  private anonymousShape = 0;
  private pathSegments = 0;
  private recovering = false;
  private readonly diagnostics: Diagnostic[] = [];

  constructor(source: string | Token[]) {
    this.tokens = typeof source === "string" ? lex(source) : source;
  }

  parse(): Program {
    const statements = this.parseBlock([]);
    if (!this.isAtEnd()) this.fail(this.peek(), 'Unexpected "end" outside a block.', 'Remove "end" or add a matching block statement.');
    return { statements };
  }

  parseRecovering(): { program: Program; diagnostics: Diagnostic[] } {
    this.recovering = true;
    const program = { statements: this.parseBlock([]) };
    return { program, diagnostics: this.diagnostics };
  }

  private parseBlock(stops: string[]): Statement[] {
    const statements: Statement[] = [];
    this.skipNewlines();
    while (!this.isAtEnd() && !stops.some((stop) => this.isWord(stop))) {
      try {
        statements.push(this.parseStatement());
        if (!this.isAtEnd() && !this.checkKind("newline") && !this.isBlockStop()) {
          this.fail(this.peek(), "Only one statement is allowed on each line.", "Move this statement to a new line.");
        }
      } catch (error) {
        if (!this.recovering || !(error instanceof LineFXError)) throw error;
        this.diagnostics.push({
          code: error.code,
          line: error.line,
          column: error.column,
          message: error.message,
          suggestion: error.suggestion,
        });
        while (!this.isAtEnd() && !this.checkKind("newline") &&
            !stops.some((stop) => this.isWord(stop))) {
          this.advance();
        }
      }
      this.skipNewlines();
    }
    return statements;
  }

  private parseStatement(): Statement {
    const start = this.peek();
    const word = this.word();
    switch (word) {
      case "canvas": {
        this.advance();
        if (this.matchWord("preset")) {
          const preset = this.identifier();
          const dimensions = canvasPresets[String(preset.value).toLowerCase()];
          if (!dimensions) {
            this.fail(preset, `I don't recognize the canvas preset "${String(preset.value)}".`,
              `Choose square, portrait, story, or landscape.`);
          }
          return {
            kind: "canvas",
            ...this.location(start),
            width: { kind: "literal", value: dimensions[0], ...this.location(preset) },
            height: { kind: "literal", value: dimensions[1], ...this.location(preset) },
          };
        }
        return { kind: "canvas", ...this.location(start), width: this.expression(), height: this.expression() };
      }
      case "layout":
        return this.parseLayout(start);
      case "font":
        return this.parseFont(start);
      case "gradient":
        return this.parseGradient(start);
      case "frame":
        this.advance();
        this.requireWord("rate");
        return { kind: "frameRate", ...this.location(start), value: this.expression() };
      case "duration":
        this.advance();
        return { kind: "duration", ...this.location(start), value: this.expression() };
      case "scene":
        return this.parseScene(start);
      case "clip":
        return this.parseClip(start);
      case "audio":
        return this.parseAudio(start);
      case "transition":
        return this.parseTransition(start);
      case "background":
        this.advance();
        return { kind: "background", ...this.location(start), color: this.expression() };
      case "seed":
        this.advance();
        return { kind: "seed", ...this.location(start), value: this.expression() };
      case "let":
        this.advance();
        return { kind: "let", ...this.location(start), name: this.identifier().value as string,
          value: (this.requireWord("be"), this.expression()) };
      case "set":
        return this.parseSet(start);
      case "add":
        return this.parseAdd(start);
      case "circle":
        return this.parseCircle(start);
      case "rect":
        return this.parseRect(start);
      case "line":
        return this.parseLine(start);
      case "polygon":
        return this.parsePolygon(start);
      case "path":
        return this.parsePath(start);
      case "text":
        return this.parseText(start);
      case "image":
        return this.parseImage(start);
      case "move":
      case "rotate":
      case "scale":
        return this.parseTransform(start, word);
      case "animate":
        return this.parseAnimate(start);
      case "sequence":
      case "parallel":
      case "group":
        return this.parseScopedBlock(start, word);
      case "loop":
        return this.parseLoop(start);
      case "if":
        return this.parseIf(start);
      case "repeat":
        return this.parseRepeat(start);
      case "for":
        return this.parseFor(start);
      case "function":
        return this.parseFunction(start);
      case "call":
        return this.parseCallStatement(start);
      case "return":
        this.advance();
        return { kind: "return", ...this.location(start),
          ...(!this.checkKind("newline") && !this.isAtEnd() ? { value: this.expression() } : {}) };
      case "component":
        return this.parseComponent(start);
      case "place":
        return this.parsePlace(start);
      case "import":
        return this.parseImport(start);
      case "export":
        return this.parseExport(start);
      default:
        this.fail(start, `I don't recognize "${String(start.value)}" as a statement.`, "Start with a LineFX keyword such as circle, canvas, let, or animate.");
    }
  }

  private parseCircle(start: Token): Statement {
    this.advance();
    const name = this.optionalShapeName();
    const layout = this.optionalLayout();
    this.requireWord("at");
    const position = this.position();
    this.requireWord("size");
    const size = this.expression();
    return { kind: "circle", ...this.location(start), name, ...(layout ? { layout } : {}), position, size, style: this.style() };
  }

  private parseLayout(start: Token): LayoutStatement {
    this.advance();
    const name = this.identifier().value as string;
    this.requireWord("at");
    const position = this.position();
    this.requireWord("width");
    const width = this.expression();
    this.requireWord("height");
    const height = this.expression();
    return { kind: "layout", ...this.location(start), name, position, width, height };
  }

  private parseFont(start: Token): FontStatement {
    this.advance();
    const family = this.consumeKind("string", "Expected a quoted font family name.",
      'Write font "Brand Sans" weight 400 from "fonts/brand-regular.woff2".');
    this.requireWord("weight");
    const weight = this.consumeKind("number", "Expected a numeric font weight.",
      "Use a weight from 100 to 900 in increments of 100.");
    this.requireWord("from");
    const source = this.consumeKind("string", "Expected a quoted local font asset path.",
      'Use a local WOFF2, TTF, or OTF path such as "fonts/brand.woff2".');
    return {
      kind: "font",
      ...this.location(start),
      family: family.value as string,
      weight: weight.value as number,
      source: source.value as string,
    };
  }

  private parseGradient(start: Token): Statement {
    this.advance();
    const name = this.identifier().value as string;
    if (this.checkKind("newline")) this.skipNewlines();
    const type = this.matchWord("linear") ? "linear" : this.matchWord("radial") ? "radial" : undefined;
    if (!type) this.fail(this.peek(), 'Expected "linear" or "radial" after the gradient name.', 'Use gradient name linear ... or gradient name radial ...');
    let from: { x: Expression; y: Expression } | undefined;
    let to: { x: Expression; y: Expression } | undefined;
    let at: { x: Expression; y: Expression } | undefined;
    let radius: Expression | undefined;
    if (type === "linear") {
      this.requireWord("from");
      const x = this.expression(0, true);
      const y = this.expression();
      from = { x, y };
      this.requireWord("to");
      const x2 = this.expression(0, true);
      const y2 = this.expression();
      to = { x: x2, y: y2 };
    } else {
      this.requireWord("at");
      const x = this.expression(0, true);
      const y = this.expression();
      at = { x, y };
      this.requireWord("radius");
      radius = this.expression();
    }
    const stops: Array<{ offset: Expression; color: Expression; line: number; column: number }> = [];
    if (this.checkKind("newline")) this.skipNewlines();
    while (!this.isAtEnd() && !this.isWord("end")) {
      const stop = this.peek();
      this.requireWord("stop");
      const offset = this.expression();
      const color = this.expression();
      stops.push({ offset, color, ...this.location(stop) });
      if (this.checkKind("newline")) this.skipNewlines();
    }
    this.requireWord("end");
    return { kind: "gradient", ...this.location(start), name, type,
      ...(from ? { from } : {}), ...(to ? { to } : {}),
      ...(at ? { at } : {}), ...(radius ? { radius } : {}), stops };
  }

  private parseSet(start: Token): Statement {
    this.advance();
    const name = this.identifier().value as string;
    if (this.matchWord("at")) {
      const index = this.expression(4, false, true, true);
      this.requireWord("to");
      return { kind: "setIndex", ...this.location(start), name, index, value: this.expression() };
    }
    if (this.matchValue(".")) {
      const field = this.identifier().value as string;
      this.requireWord("to");
      return { kind: "setField", ...this.location(start), name, field, value: this.expression() };
    }
    this.requireWord("to");
    return { kind: "set", ...this.location(start), name, value: this.expression() };
  }

  private parseAdd(start: Token): Statement {
    this.advance();
    const value = this.expression();
    this.requireWord("to");
    const name = this.identifier().value as string;
    return { kind: "add", ...this.location(start), value, name };
  }

  private parseRect(start: Token): Statement {
    this.advance();
    const name = this.optionalShapeName();
    const layout = this.optionalLayout();
    this.requireWord("at");
    const position = this.position();
    this.requireWord("width");
    const width = this.expression();
    this.requireWord("height");
    const height = this.expression();
    return { kind: "rect", ...this.location(start), name, ...(layout ? { layout } : {}), position, width, height, style: this.style() };
  }

  private parseLine(start: Token): Statement {
    this.advance();
    const name = this.optionalShapeName();
    const layout = this.optionalLayout();
    this.requireWord("from");
    const from = this.position();
    this.requireWord("to");
    const to = this.position();
    return { kind: "line", ...this.location(start), name, ...(layout ? { layout } : {}), from, to, style: this.style() };
  }

  private parsePolygon(start: Token): Statement {
    this.advance();
    const name = this.optionalShapeName();
    const layout = this.optionalLayout();
    this.requireWord("at");
    const position = this.position();
    this.requireWord("points");
    const points: Array<[Expression, Expression]> = [];
    do {
      points.push([this.expression(0, true), this.expression()]);
      if (!this.matchValue(",")) break;
    } while (!this.checkKind("newline") && !this.isAtEnd());
    if (points.length < 3) {
      this.fail(start, "A polygon needs at least three points.", "Add three or more x/y point pairs.");
    }

    return { kind: "polygon", ...this.location(start), name, ...(layout ? { layout } : {}), position, points, style: this.style() };
  }

  private parsePath(start: Token): Statement {
    this.advance();
    const name = this.optionalShapeName();
    const layout = this.optionalLayout();
    this.requireWord("at");
    const position = this.position();
    const style = this.style();
    const commands: PathStatement["commands"] = [];
    this.skipNewlines();
    while (!this.isAtEnd() && !this.isWord("end")) {
      const command = this.peek();
      const word = this.word();
      this.advance();
      let parsed: PathStatement["commands"][number];
      if (word === "move" || word === "line") {
        const x = this.expression(0, true);
        const y = this.expression();
        parsed = { kind: word, ...this.location(command), x, y };
      } else if (word === "quadratic") {
        const cx = this.expression(0, true);
        const cy = this.expression(0, true);
        const x = this.expression(0, true);
        const y = this.expression();
        parsed = { kind: "quadratic", ...this.location(command), cx, cy, x, y };
      } else if (word === "cubic" || word === "curve") {
        const c1x = this.expression(0, true);
        const c1y = this.expression(0, true);
        const c2x = this.expression(0, true);
        const c2y = this.expression(0, true);
        const x = this.expression(0, true);
        const y = this.expression();
        parsed = { kind: "cubic", ...this.location(command), c1x, c1y, c2x, c2y, x, y };
      } else if (word === "close") {
        parsed = { kind: "close", ...this.location(command) };
      } else {
        this.fail(command, `I don't recognize "${word}" as a path command.`, "Use move, line, quadratic, cubic, curve, or close.");
      }
      if (!this.checkKind("newline") && !this.isAtEnd() && !this.isWord("end")) {
        this.fail(this.peek(), `"${word}" got the wrong number of values.`, "Use the exact command arity: move/line 2, quadratic 4, cubic/curve 6, close 0.");
      }
      if (word !== "move" && word !== "close") {
        this.pathSegments++;
        if (this.pathSegments > 1000) this.fail(command, "This program exceeds the 1000 path segment limit.", "Split the drawing across fewer path segments.");
      }
      commands.push(parsed);
      this.skipNewlines();
    }
    this.requireWord("end");
    return { kind: "path", ...this.location(start), name, ...(layout ? { layout } : {}), position, style, commands };
  }

  private parseText(start: Token): Statement {
    this.advance();
    let name = this.generatedName(start);
    if (this.checkKind("identifier") && this.peek(1).kind === "string") {
      name = this.advance().value as string;
    }

    const text = this.consumeKind("string", "Expected quoted text after text.", 'Write text "Hello" at center size 32.');
    const layout = this.optionalLayout();
    this.requireWord("at");
    const position = this.position();
    this.requireWord("size");
    const size = this.expression();
    const style = this.style(true);
    let from: Expression | undefined;
    let to: Expression | undefined;
    if (this.matchWord("from")) {
      from = this.expression();
      this.requireWord("to");
      to = this.expression();
    }
    return {
      kind: "text", ...this.location(start), name, text: text.value as string,
      ...(layout ? { layout } : {}), position, size, style,
      ...(from ? { from, to } : {}),
    };
  }

  private parseScene(start: Token): SceneStatement {
    this.advance();
    const name = this.identifier().value as string;
    this.requireWord("for");
    const duration = this.expression();
    const body = this.parseBlock(["end"]);
    this.requireWord("end");
    return { kind: "scene", ...this.location(start), name, duration, body };
  }

  private parseClip(start: Token): ClipStatement {
    this.advance();
    const name = this.identifier().value as string;
    this.requireWord("from");
    const source = this.consumeKind("string", "Expected a quoted local video path.",
      'Use clip shot from "media/shot.mp4" trim 1s to 4s.');
    this.requireWord("trim");
    const trimStart = this.expression();
    this.requireWord("to");
    const trimEnd = this.expression();
    const volume = this.matchWord("volume") ? this.expression() : undefined;
    const muted = this.matchWord("mute");
    return {
      kind: "clip", ...this.location(start), name, source: source.value as string,
      trimStart, trimEnd, ...(volume ? { volume } : {}), ...(muted ? { muted: true } : {}),
    };
  }

  private parseAudio(start: Token): AudioStatement {
    this.advance();
    const name = this.identifier().value as string;
    this.requireWord("from");
    const source = this.consumeKind("string", "Expected a quoted local audio path.",
      'Use audio score from "media/score.wav" at 0s volume 0.3.');
    this.requireWord("at");
    const at = this.expression();
    this.requireWord("volume");
    const volume = this.expression();
    let trimStart: Expression | undefined;
    let trimEnd: Expression | undefined;
    if (this.matchWord("trim")) {
      trimStart = this.expression();
      this.requireWord("to");
      trimEnd = this.expression();
    }
    return {
      kind: "audio", ...this.location(start), name, source: source.value as string,
      at, volume, ...(trimStart ? { trimStart, trimEnd } : {}),
    };
  }

  private parseTransition(start: Token): TransitionStatement {
    this.advance();
    const from = this.identifier().value as string;
    this.requireWord("to");
    const to = this.identifier().value as string;
    this.requireWord("fade");
    this.requireWord("over");
    const duration = this.expression();
    return { kind: "transition", ...this.location(start), from, to, type: "fade", duration };
  }

  private parseImage(start: Token): Statement {
    this.advance();
    const name = this.optionalShapeName();
    const source = this.consumeKind("string", "Expected a quoted local asset path after image.", 'Write image poster "assets/poster.webp" at center width 480 height 640.');
    const layout = this.optionalLayout();
    this.requireWord("at");
    const position = this.position();
    this.requireWord("width");
    const width = this.expression();
    this.requireWord("height");
    const height = this.expression();
    return { kind: "image", ...this.location(start), name, ...(layout ? { layout } : {}), source: source.value as string,
      position, width, height };
  }

  private parseTransform(start: Token, kind: "move" | "rotate" | "scale"): Statement {
    this.advance();
    const name = this.identifier().value as string;
    this.requireWord("by");
    if (kind === "move") {
      return { kind, ...this.location(start), name, x: this.expression(0, true), y: this.expression() };
    }
    return { kind, ...this.location(start), name, value: this.expression() };
  }

  private parseAnimate(start: Token): AnimateStatement {
    this.advance();
    const first = this.identifier().value as string;
    const name = this.isWord("to") ? undefined : first;
    const property = name ? this.identifier().value as string : first;
    if (!animationProperties.has(property.toLowerCase())) {
      this.fail(this.previous(), `I can't animate "${property}".`, `Try one of: ${[...animationProperties].join(", ")}.`);
    }
    this.requireWord("to");
    const value = this.expression();
    this.requireWord("over");
    const duration = this.expression();
    let delay: Expression | undefined;
    let easing: AnimateStatement["easing"] = "linear";
    if (this.matchWord("delay")) delay = this.expression();
    if (this.matchWord("easing")) {
      const easingToken = this.identifier();
      const easingWords = [String(easingToken.value).toLowerCase()];
      while (this.checkKind("identifier") && ["in", "out"].includes(this.word())) {
        easingWords.push(this.advance().value as string);
      }
      const requested = easingWords.join(" ") as AnimateStatement["easing"];
      if (!["linear", "ease in", "ease out", "ease in out", "back", "bounce"].includes(requested)) {
        this.fail(easingToken, `Unknown easing "${requested}".`, "Use linear, ease in, ease out, ease in out, back, or bounce.");
      }
      easing = requested;
    }
    return { kind: "animate", ...this.location(start), ...(name ? { name } : {}), property, value, duration, ...(delay ? { delay } : {}), easing };
  }

  private parseScopedBlock(start: Token, kind: "sequence" | "parallel" | "group"): Statement {
    this.advance();
    const name = kind === "group" ? this.identifier().value as string : undefined;
    const body = this.parseBlock(["end"]);
    this.requireWord("end");
    if (kind === "group") return { kind, ...this.location(start), name: name!, body };
    return { kind, ...this.location(start), body };
  }

  private parseLoop(start: Token): Statement {
    this.advance();
    let count: Expression | undefined;
    if (this.matchWord("forever")) {
      count = undefined;
    } else {
      count = this.expression();
      this.requireWord("times");
    }
    const body = this.parseBlock(["end"]);
    this.requireWord("end");
    return { kind: "loop", ...this.location(start), ...(count ? { count } : {}), body };
  }

  private parseIf(start: Token): Statement {
    this.advance();
    const condition = this.expression();
    const consequent = this.parseBlock(["else", "end"]);
    const alternate = this.matchWord("else") ? this.parseBlock(["end"]) : [];
    this.requireWord("end");
    return { kind: "if", ...this.location(start), condition, consequent, alternate };
  }

  private parseRepeat(start: Token): Statement {
    this.advance();
    const count = this.expression();
    this.requireWord("times");
    const body = this.parseBlock(["end"]);
    this.requireWord("end");
    return { kind: "repeat", ...this.location(start), count, body };
  }

  private parseFor(start: Token): Statement {
    this.advance();
    const name = this.identifier().value as string;
    this.requireWord("from");
    const from = this.expression();
    this.requireWord("to");
    const to = this.expression();
    const step = this.matchWord("step") ? this.expression() : {
      kind: "literal" as const, value: 1, ...this.location(this.previous()),
    };
    const body = this.parseBlock(["end"]);
    this.requireWord("end");
    return { kind: "for", ...this.location(start), name, start: from, end: to, step, body };
  }

  private parseFunction(start: Token): FunctionStatement {
    this.advance();
    const name = this.identifier().value as string;
    this.requireValue("(");
    const parameters: string[] = [];
    if (!this.checkValue(")")) {
      do {
        parameters.push(this.identifier().value as string);
      } while (this.matchValue(","));
    }
    this.requireValue(")");
    const body = this.parseBlock(["end"]);
    this.requireWord("end");
    return { kind: "function", ...this.location(start), name, parameters, body };
  }

  private parseComponent(start: Token): ComponentStatement {
    this.advance();
    const name = this.identifier().value as string;
    this.requireValue("(");
    const parameters: string[] = [];
    if (!this.checkValue(")")) {
      do {
        parameters.push(this.identifier().value as string);
      } while (this.matchValue(","));
    }
    this.requireValue(")");
    const body = this.parseBlock(["end"]);
    this.requireWord("end");
    return { kind: "component", ...this.location(start), name, parameters, body };
  }

  private parsePlace(start: Token): PlaceStatement {
    this.advance();
    const component = this.identifier().value as string;
    const { arguments: args } = this.callArguments(component);
    this.requireWord("as");
    const name = this.identifier().value as string;
    this.requireWord("at");
    const x = this.expression(0, true);
    const y = this.expression();
    return { kind: "place", ...this.location(start), component, arguments: args, name, x, y };
  }

  private parseCallStatement(start: Token): Statement {
    this.advance();
    const { name, arguments: args } = this.callArguments();
    return { kind: "call", ...this.location(start), name, arguments: args };
  }

  private parseImport(start: Token): Statement {
    this.advance();
    this.requireValue("{");
    const names: string[] = [];
    if (!this.checkValue("}")) {
      do {
        names.push(this.identifier().value as string);
      } while (this.matchValue(","));
    }
    this.requireValue("}");
    this.requireWord("from");
    const source = this.consumeKind("string", "Expected a relative .lfx file path.", 'Write from "./brand.lfx".');
    return { kind: "import", ...this.location(start), names, source: source.value as string };
  }

  private parseExport(start: Token): Statement {
    this.advance();
    this.requireValue("{");
    const names: string[] = [];
    if (!this.checkValue("}")) {
      do {
        names.push(this.identifier().value as string);
      } while (this.matchValue(","));
    }
    this.requireValue("}");
    return { kind: "export", ...this.location(start), names };
  }

  private position(): ShapePosition {
    const vertical = (): "top" | "center" | "bottom" => {
      if (this.matchWord("top")) return "top";
      if (this.matchWord("bottom")) return "bottom";
      this.matchWord("center");
      return "center";
    };
    const horizontal = (): "left" | "center" | "right" => {
      if (this.matchWord("left")) return "left";
      if (this.matchWord("right")) return "right";
      this.matchWord("center");
      return "center";
    };
    if (this.matchWord("center")) {
      return { kind: "anchor", x: "center", y: vertical() };
    }
    if (this.matchWord("left")) {
      return { kind: "anchor", x: "left", y: vertical() };
    }
    if (this.matchWord("right")) {
      return { kind: "anchor", x: "right", y: vertical() };
    }
    if (this.matchWord("top")) {
      return { kind: "anchor", x: horizontal(), y: "top" };
    }
    if (this.matchWord("bottom")) {
      return { kind: "anchor", x: horizontal(), y: "bottom" };
    }
    return { kind: "coordinates", x: this.expression(0, true), y: this.expression() };
  }

  private optionalLayout(): string | undefined {
    if (!this.matchWord("in")) return undefined;
    return this.identifier().value as string;
  }

  private style(allowTypography = false): ShapeStyle {
    const style: ShapeStyle = {};
    while (!this.checkKind("newline") && !this.isAtEnd()) {
      if (allowTypography && this.isWord("from")) break;
      if (this.matchWord("color") || this.matchWord("fill")) {
        style.color = this.expression();
      } else if (this.matchWord("stroke")) {
        style.strokeColor = this.expression();
        if (!this.checkKind("newline") && !this.isAtEnd() &&
            !["color", "fill", "stroke", "opacity"].some((word) => this.isWord(word))) {
          style.strokeWidth = this.expression();
        }
      } else if (this.matchWord("opacity")) {
        style.opacity = this.expression();
      } else if (allowTypography && this.matchWord("font")) {
        if (style.fontFamily !== undefined) this.fail(this.previous(), "A text style can only set one font family.", "Remove the duplicate font clause.");
        style.fontFamily = this.consumeKind("string", "Expected a quoted font family name.",
          'Use font "sans", font "serif", or a registered custom family.').value as string;
      } else if (allowTypography && this.matchWord("weight")) {
        if (style.fontWeight !== undefined) this.fail(this.previous(), "A text style can only set one font weight.", "Remove the duplicate weight clause.");
        style.fontWeight = this.expression();
      } else {
        this.fail(this.peek(), `I don't recognize "${String(this.peek().value)}" in this shape's style.`,
          allowTypography ? "Use color, fill, stroke, opacity, font, or weight." : "Use color, fill, stroke, or opacity.");
      }
    }
    return style;
  }

  private optionalShapeName(): string {
    if (this.checkKind("identifier") && !this.isWord("at") && !this.isWord("from") && !this.isWord("in")) {
      return this.advance().value as string;
    }
    return this.generatedName(this.peek());
  }

  private generatedName(token: Token): string {
    this.anonymousShape++;
    return `__shape_${token.line}_${token.column}_${this.anonymousShape}`;
  }

  private expression(
    minPrecedence = 0,
    stopAtAttachedMinus = false,
    stopAtAttachedAt = false,
    stopAtAttachedDot = false,
  ): Expression {
    const token = this.advance();
    let left: Expression;
    if (token.kind === "number") {
      left = { kind: "literal", value: token.value as number, ...this.location(token) };
    } else if (token.kind === "time") {
      left = { kind: "time", value: token.value as number, ...this.location(token) };
    } else if (token.kind === "frame") {
      left = { kind: "frame", value: token.value as number, ...this.location(token) };
    } else if (token.kind === "string" || token.kind === "color") {
      left = { kind: "literal", value: token.value as string, ...this.location(token) };
    } else if (token.kind === "identifier") {
      const word = String(token.value).toLowerCase();
      if (word === "true" || word === "false") {
        left = { kind: "literal", value: word === "true", ...this.location(token) };
      } else if (word === "not") {
        left = { kind: "unary", operator: "not", operand: this.expression(6), ...this.location(token) };
      } else if (this.checkValue("(")) {
        const call = this.callArguments(token.value as string);
        left = { kind: "call", name: call.name, arguments: call.arguments, ...this.location(token) };
      } else if (word === "mouse" && this.checkKind("identifier") &&
          ["x", "y"].includes(this.word())) {
        const axis = this.advance().value as "x" | "y";
        left = { kind: "input", source: "mouse", axis, ...this.location(token) };
      } else if (word === "key" && this.checkKind("string")) {
        const key = this.advance().value as string;
        this.requireWord("is");
        this.requireWord("down");
        left = { kind: "input", source: "key", key, ...this.location(token) };
      } else {
        left = { kind: "identifier", name: token.value as string, ...this.location(token) };
      }
    } else if (token.kind === "operator" && ["-", "+"].includes(String(token.value))) {
      left = { kind: "unary", operator: token.value as "-" | "+", operand: this.expression(6), ...this.location(token) };
    } else if (token.value === "(") {
      left = this.expression();
      this.requireValue(")");
    } else if (token.value === "[") {
      const elements: Expression[] = [];
      if (!this.checkValue("]")) {
        do {
          elements.push(this.expression());
        } while (this.matchValue(","));
      }
      this.requireValue("]");
      left = { kind: "list", elements, ...this.location(token) };
    } else if (token.value === "{") {
      const fields: Array<{ name: string; value: Expression }> = [];
      const names = new Set<string>();
      if (!this.checkValue("}")) {
        do {
          const field = this.identifier().value as string;
          if (names.has(field)) this.fail(this.previous(), `The field "${field}" is declared more than once.`, "Give each record field a unique name.");
          names.add(field);
          this.requireValue(":");
          fields.push({ name: field, value: this.expression() });
        } while (this.matchValue(","));
      }
      this.requireValue("}");
      left = { kind: "record", fields, ...this.location(token) };
    } else {
      this.fail(token, "Expected a number, name, or expression.", "Add a value here, such as 12, size, or random(0, 1).");
    }

    while (true) {
      if (!stopAtAttachedAt && this.matchWord("at")) {
        const index = this.expression(4, false, true, true);
        left = { kind: "index", target: left, index, ...this.location(token) };
      } else if (!stopAtAttachedDot && this.matchValue(".")) {
        const field = this.identifier().value as string;
        left = { kind: "field", target: left, field, ...this.location(token) };
      } else {
        break;
      }
    }

    while (true) {
      const operator = this.binaryOperator();
      const precedence = operator ? binaryPrecedence[operator] : undefined;
      const next = this.peek(1);
      if (operator === undefined || precedence === undefined || precedence < minPrecedence ||
          (stopAtAttachedMinus && operator === "-" && next.column === this.peek().column + 1)) break;
      const resolvedOperator = operator;
      this.advance();
      const right = this.expression(precedence + 1);
      left = { kind: "binary", operator: resolvedOperator, left, right, ...this.location(token) };
    }
    return left;
  }

  private callArguments(name?: string): { name: string; arguments: Expression[] } {
    if (name === undefined) name = this.advance().value as string;
    this.requireValue("(");
    const args: Expression[] = [];
    if (!this.checkValue(")")) {
      do {
        args.push(this.expression());
      } while (this.matchValue(","));
    }
    this.requireValue(")");
    return { name, arguments: args };
  }

  private binaryOperator(): string | undefined {
    const token = this.peek();
    if (token.kind === "operator" && token.value in binaryPrecedence) return String(token.value);
    if (token.kind === "identifier" && ["and", "or"].includes(this.word())) return this.word();
    return undefined;
  }

  private requireWord(value: string): Token {
    if (!this.matchWord(value)) {
      this.fail(this.peek(), `Expected "${value}".`, `Add "${value}" here to complete this statement.`);
    }
    return this.previous();
  }

  private matchWord(value: string): boolean {
    if (!this.isWord(value)) return false;
    this.advance();
    return true;
  }

  private isWord(value: string): boolean {
    return this.checkKind("identifier") && this.word() === value;
  }

  private word(): string {
    return String(this.peek().value).toLowerCase();
  }

  private identifier(): Token {
    return this.consumeKind("identifier", "Expected a name here.", "Use a name such as shape, size, or item.");
  }

  private matchValue(value: string): boolean {
    if (!this.checkValue(value)) return false;
    this.advance();
    return true;
  }

  private checkValue(value: string): boolean {
    return this.peek().value === value;
  }

  private requireValue(value: string): Token {
    if (!this.matchValue(value)) {
      this.fail(this.peek(), `Expected "${value}".`, `Add "${value}" here.`);
    }
    return this.previous();
  }

  private consumeKind(kind: Token["kind"], message: string, suggestion: string): Token {
    if (this.checkKind(kind)) return this.advance();
    this.fail(this.peek(), message, suggestion);
  }

  private checkKind(kind: Token["kind"]): boolean {
    return this.peek().kind === kind;
  }

  private skipNewlines(): void {
    while (this.checkKind("newline")) this.advance();
  }

  private isBlockStop(): boolean {
    return this.isWord("end") || this.isWord("else");
  }

  private isAtEnd(): boolean {
    return this.checkKind("eof");
  }

  private peek(distance = 0): Token {
    return this.tokens[Math.min(this.current + distance, this.tokens.length - 1)]!;
  }

  private previous(): Token {
    return this.tokens[this.current - 1]!;
  }

  private advance(): Token {
    if (!this.isAtEnd()) this.current++;
    return this.previous();
  }

  private location(token: Token): { line: number; column: number } {
    return { line: token.line, column: token.column };
  }

  private fail(token: Token, message: string, suggestion: string): never {
    throw new LineFXError(message, token.line, token.column, suggestion, diagnosticCodes.parseSyntax);
  }
}

export function parse(source: string): Program {
  return new Parser(source).parse();
}

export function parseTokensRecovering(tokens: Token[]): { program: Program; diagnostics: Diagnostic[] } {
  return new Parser(tokens).parseRecovering();
}
