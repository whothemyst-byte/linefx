import { diagnosticCodes, MotifError } from "./errors.js";
import { lex } from "./lexer.js";
const binaryPrecedence = {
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
export class Parser {
    tokens;
    current = 0;
    anonymousShape = 0;
    pathSegments = 0;
    recovering = false;
    diagnostics = [];
    constructor(source) {
        this.tokens = typeof source === "string" ? lex(source) : source;
    }
    parse() {
        const statements = this.parseBlock([]);
        if (!this.isAtEnd())
            this.fail(this.peek(), 'Unexpected "end" outside a block.', 'Remove "end" or add a matching block statement.');
        return { statements };
    }
    parseRecovering() {
        this.recovering = true;
        const program = { statements: this.parseBlock([]) };
        return { program, diagnostics: this.diagnostics };
    }
    parseBlock(stops) {
        const statements = [];
        this.skipNewlines();
        while (!this.isAtEnd() && !stops.some((stop) => this.isWord(stop))) {
            try {
                statements.push(this.parseStatement());
                if (!this.isAtEnd() && !this.checkKind("newline") && !this.isBlockStop()) {
                    this.fail(this.peek(), "Only one statement is allowed on each line.", "Move this statement to a new line.");
                }
            }
            catch (error) {
                if (!this.recovering || !(error instanceof MotifError))
                    throw error;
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
    parseStatement() {
        const start = this.peek();
        const word = this.word();
        switch (word) {
            case "canvas": {
                this.advance();
                return { kind: "canvas", ...this.location(start), width: this.expression(), height: this.expression() };
            }
            case "gradient":
                return this.parseGradient(start);
            case "frame":
                this.advance();
                this.requireWord("rate");
                return { kind: "frameRate", ...this.location(start), value: this.expression() };
            case "background":
                this.advance();
                return { kind: "background", ...this.location(start), color: this.expression() };
            case "seed":
                this.advance();
                return { kind: "seed", ...this.location(start), value: this.expression() };
            case "let":
                this.advance();
                return { kind: "let", ...this.location(start), name: this.identifier().value,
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
                this.fail(start, `I don't recognize "${String(start.value)}" as a statement.`, "Start with a Motif keyword such as circle, canvas, let, or animate.");
        }
    }
    parseCircle(start) {
        this.advance();
        const name = this.optionalShapeName();
        this.requireWord("at");
        const position = this.position();
        this.requireWord("size");
        const size = this.expression();
        return { kind: "circle", ...this.location(start), name, position, size, style: this.style() };
    }
    parseGradient(start) {
        this.advance();
        const name = this.identifier().value;
        if (this.checkKind("newline"))
            this.skipNewlines();
        const type = this.matchWord("linear") ? "linear" : this.matchWord("radial") ? "radial" : undefined;
        if (!type)
            this.fail(this.peek(), 'Expected "linear" or "radial" after the gradient name.', 'Use gradient name linear ... or gradient name radial ...');
        let from;
        let to;
        let at;
        let radius;
        if (type === "linear") {
            this.requireWord("from");
            const x = this.expression(0, true);
            const y = this.expression();
            from = { x, y };
            this.requireWord("to");
            const x2 = this.expression(0, true);
            const y2 = this.expression();
            to = { x: x2, y: y2 };
        }
        else {
            this.requireWord("at");
            const x = this.expression(0, true);
            const y = this.expression();
            at = { x, y };
            this.requireWord("radius");
            radius = this.expression();
        }
        const stops = [];
        if (this.checkKind("newline"))
            this.skipNewlines();
        while (!this.isAtEnd() && !this.isWord("end")) {
            const stop = this.peek();
            this.requireWord("stop");
            const offset = this.expression();
            const color = this.expression();
            stops.push({ offset, color, ...this.location(stop) });
            if (this.checkKind("newline"))
                this.skipNewlines();
        }
        this.requireWord("end");
        return { kind: "gradient", ...this.location(start), name, type,
            ...(from ? { from } : {}), ...(to ? { to } : {}),
            ...(at ? { at } : {}), ...(radius ? { radius } : {}), stops };
    }
    parseSet(start) {
        this.advance();
        const name = this.identifier().value;
        if (this.matchWord("at")) {
            const index = this.expression(4, false, true, true);
            this.requireWord("to");
            return { kind: "setIndex", ...this.location(start), name, index, value: this.expression() };
        }
        if (this.matchValue(".")) {
            const field = this.identifier().value;
            this.requireWord("to");
            return { kind: "setField", ...this.location(start), name, field, value: this.expression() };
        }
        this.requireWord("to");
        return { kind: "set", ...this.location(start), name, value: this.expression() };
    }
    parseAdd(start) {
        this.advance();
        const value = this.expression();
        this.requireWord("to");
        const name = this.identifier().value;
        return { kind: "add", ...this.location(start), value, name };
    }
    parseRect(start) {
        this.advance();
        const name = this.optionalShapeName();
        this.requireWord("at");
        const position = this.position();
        this.requireWord("width");
        const width = this.expression();
        this.requireWord("height");
        const height = this.expression();
        return { kind: "rect", ...this.location(start), name, position, width, height, style: this.style() };
    }
    parseLine(start) {
        this.advance();
        const name = this.optionalShapeName();
        this.requireWord("from");
        const from = this.position();
        this.requireWord("to");
        const to = this.position();
        return { kind: "line", ...this.location(start), name, from, to, style: this.style() };
    }
    parsePolygon(start) {
        this.advance();
        const name = this.optionalShapeName();
        this.requireWord("at");
        const position = this.position();
        this.requireWord("points");
        const points = [];
        do {
            points.push([this.expression(0, true), this.expression()]);
            if (!this.matchValue(","))
                break;
        } while (!this.checkKind("newline") && !this.isAtEnd());
        if (points.length < 3) {
            this.fail(start, "A polygon needs at least three points.", "Add three or more x/y point pairs.");
        }
        return { kind: "polygon", ...this.location(start), name, position, points, style: this.style() };
    }
    parsePath(start) {
        this.advance();
        const name = this.optionalShapeName();
        this.requireWord("at");
        const position = this.position();
        const style = this.style();
        const commands = [];
        this.skipNewlines();
        while (!this.isAtEnd() && !this.isWord("end")) {
            const command = this.peek();
            const word = this.word();
            this.advance();
            let parsed;
            if (word === "move" || word === "line") {
                const x = this.expression(0, true);
                const y = this.expression();
                parsed = { kind: word, ...this.location(command), x, y };
            }
            else if (word === "quadratic") {
                const cx = this.expression(0, true);
                const cy = this.expression(0, true);
                const x = this.expression(0, true);
                const y = this.expression();
                parsed = { kind: "quadratic", ...this.location(command), cx, cy, x, y };
            }
            else if (word === "cubic" || word === "curve") {
                const c1x = this.expression(0, true);
                const c1y = this.expression(0, true);
                const c2x = this.expression(0, true);
                const c2y = this.expression(0, true);
                const x = this.expression(0, true);
                const y = this.expression();
                parsed = { kind: "cubic", ...this.location(command), c1x, c1y, c2x, c2y, x, y };
            }
            else if (word === "close") {
                parsed = { kind: "close", ...this.location(command) };
            }
            else {
                this.fail(command, `I don't recognize "${word}" as a path command.`, "Use move, line, quadratic, cubic, curve, or close.");
            }
            if (!this.checkKind("newline") && !this.isAtEnd() && !this.isWord("end")) {
                this.fail(this.peek(), `"${word}" got the wrong number of values.`, "Use the exact command arity: move/line 2, quadratic 4, cubic/curve 6, close 0.");
            }
            if (word !== "move" && word !== "close") {
                this.pathSegments++;
                if (this.pathSegments > 1000)
                    this.fail(command, "This program exceeds the 1000 path segment limit.", "Split the drawing across fewer path segments.");
            }
            commands.push(parsed);
            this.skipNewlines();
        }
        this.requireWord("end");
        return { kind: "path", ...this.location(start), name, position, style, commands };
    }
    parseText(start) {
        this.advance();
        let name = this.generatedName(start);
        if (this.checkKind("identifier") && this.peek(1).kind === "string") {
            name = this.advance().value;
        }
        const text = this.consumeKind("string", "Expected quoted text after text.", 'Write text "Hello" at center size 32.');
        this.requireWord("at");
        const position = this.position();
        this.requireWord("size");
        const size = this.expression();
        return { kind: "text", ...this.location(start), name, text: text.value, position, size, style: this.style() };
    }
    parseImage(start) {
        this.advance();
        const name = this.optionalShapeName();
        const source = this.consumeKind("string", "Expected a quoted local asset path after image.", 'Write image poster "assets/poster.webp" at center width 480 height 640.');
        this.requireWord("at");
        const position = this.position();
        this.requireWord("width");
        const width = this.expression();
        this.requireWord("height");
        const height = this.expression();
        return { kind: "image", ...this.location(start), name, source: source.value,
            position, width, height };
    }
    parseTransform(start, kind) {
        this.advance();
        const name = this.identifier().value;
        this.requireWord("by");
        if (kind === "move") {
            return { kind, ...this.location(start), name, x: this.expression(0, true), y: this.expression() };
        }
        return { kind, ...this.location(start), name, value: this.expression() };
    }
    parseAnimate(start) {
        this.advance();
        const first = this.identifier().value;
        const name = this.isWord("to") ? undefined : first;
        const property = name ? this.identifier().value : first;
        if (!animationProperties.has(property.toLowerCase())) {
            this.fail(this.previous(), `I can't animate "${property}".`, `Try one of: ${[...animationProperties].join(", ")}.`);
        }
        this.requireWord("to");
        const value = this.expression();
        this.requireWord("over");
        const duration = this.expression();
        let delay;
        let easing = "linear";
        if (this.matchWord("delay"))
            delay = this.expression();
        if (this.matchWord("easing")) {
            const easingToken = this.identifier();
            const easingWords = [String(easingToken.value).toLowerCase()];
            while (this.checkKind("identifier") && ["in", "out"].includes(this.word())) {
                easingWords.push(this.advance().value);
            }
            const requested = easingWords.join(" ");
            if (!["linear", "ease in", "ease out", "ease in out", "back", "bounce"].includes(requested)) {
                this.fail(easingToken, `Unknown easing "${requested}".`, "Use linear, ease in, ease out, ease in out, back, or bounce.");
            }
            easing = requested;
        }
        return { kind: "animate", ...this.location(start), ...(name ? { name } : {}), property, value, duration, ...(delay ? { delay } : {}), easing };
    }
    parseScopedBlock(start, kind) {
        this.advance();
        const name = kind === "group" ? this.identifier().value : undefined;
        const body = this.parseBlock(["end"]);
        this.requireWord("end");
        if (kind === "group")
            return { kind, ...this.location(start), name: name, body };
        return { kind, ...this.location(start), body };
    }
    parseLoop(start) {
        this.advance();
        let count;
        if (this.matchWord("forever")) {
            count = undefined;
        }
        else {
            count = this.expression();
            this.requireWord("times");
        }
        const body = this.parseBlock(["end"]);
        this.requireWord("end");
        return { kind: "loop", ...this.location(start), ...(count ? { count } : {}), body };
    }
    parseIf(start) {
        this.advance();
        const condition = this.expression();
        const consequent = this.parseBlock(["else", "end"]);
        const alternate = this.matchWord("else") ? this.parseBlock(["end"]) : [];
        this.requireWord("end");
        return { kind: "if", ...this.location(start), condition, consequent, alternate };
    }
    parseRepeat(start) {
        this.advance();
        const count = this.expression();
        this.requireWord("times");
        const body = this.parseBlock(["end"]);
        this.requireWord("end");
        return { kind: "repeat", ...this.location(start), count, body };
    }
    parseFor(start) {
        this.advance();
        const name = this.identifier().value;
        this.requireWord("from");
        const from = this.expression();
        this.requireWord("to");
        const to = this.expression();
        const step = this.matchWord("step") ? this.expression() : {
            kind: "literal", value: 1, ...this.location(this.previous()),
        };
        const body = this.parseBlock(["end"]);
        this.requireWord("end");
        return { kind: "for", ...this.location(start), name, start: from, end: to, step, body };
    }
    parseFunction(start) {
        this.advance();
        const name = this.identifier().value;
        this.requireValue("(");
        const parameters = [];
        if (!this.checkValue(")")) {
            do {
                parameters.push(this.identifier().value);
            } while (this.matchValue(","));
        }
        this.requireValue(")");
        const body = this.parseBlock(["end"]);
        this.requireWord("end");
        return { kind: "function", ...this.location(start), name, parameters, body };
    }
    parseComponent(start) {
        this.advance();
        const name = this.identifier().value;
        this.requireValue("(");
        const parameters = [];
        if (!this.checkValue(")")) {
            do {
                parameters.push(this.identifier().value);
            } while (this.matchValue(","));
        }
        this.requireValue(")");
        const body = this.parseBlock(["end"]);
        this.requireWord("end");
        return { kind: "component", ...this.location(start), name, parameters, body };
    }
    parsePlace(start) {
        this.advance();
        const component = this.identifier().value;
        const { arguments: args } = this.callArguments(component);
        this.requireWord("as");
        const name = this.identifier().value;
        this.requireWord("at");
        const x = this.expression(0, true);
        const y = this.expression();
        return { kind: "place", ...this.location(start), component, arguments: args, name, x, y };
    }
    parseCallStatement(start) {
        this.advance();
        const { name, arguments: args } = this.callArguments();
        return { kind: "call", ...this.location(start), name, arguments: args };
    }
    parseImport(start) {
        this.advance();
        this.requireValue("{");
        const names = [];
        if (!this.checkValue("}")) {
            do {
                names.push(this.identifier().value);
            } while (this.matchValue(","));
        }
        this.requireValue("}");
        this.requireWord("from");
        const source = this.consumeKind("string", "Expected a relative .motif file path.", 'Write from "./brand.motif".');
        return { kind: "import", ...this.location(start), names, source: source.value };
    }
    parseExport(start) {
        this.advance();
        this.requireValue("{");
        const names = [];
        if (!this.checkValue("}")) {
            do {
                names.push(this.identifier().value);
            } while (this.matchValue(","));
        }
        this.requireValue("}");
        return { kind: "export", ...this.location(start), names };
    }
    position() {
        if (this.matchWord("center"))
            return { kind: "anchor", x: "center", y: "center" };
        if (this.matchWord("left")) {
            const y = this.matchWord("top") ? "top" : this.matchWord("bottom") ? "bottom" : "center";
            return { kind: "anchor", x: "left", y };
        }
        if (this.matchWord("right")) {
            const y = this.matchWord("top") ? "top" : this.matchWord("bottom") ? "bottom" : "center";
            return { kind: "anchor", x: "right", y };
        }
        if (this.matchWord("top")) {
            const x = this.matchWord("left") ? "left" : this.matchWord("right") ? "right" : "center";
            return { kind: "anchor", x, y: "top" };
        }
        if (this.matchWord("bottom")) {
            const x = this.matchWord("left") ? "left" : this.matchWord("right") ? "right" : "center";
            return { kind: "anchor", x, y: "bottom" };
        }
        return { kind: "coordinates", x: this.expression(0, true), y: this.expression() };
    }
    style() {
        const style = {};
        while (!this.checkKind("newline") && !this.isAtEnd()) {
            if (this.matchWord("color") || this.matchWord("fill")) {
                style.color = this.expression();
            }
            else if (this.matchWord("stroke")) {
                style.strokeColor = this.expression();
                if (!this.checkKind("newline") && !this.isAtEnd() &&
                    !["color", "fill", "stroke", "opacity"].some((word) => this.isWord(word))) {
                    style.strokeWidth = this.expression();
                }
            }
            else if (this.matchWord("opacity")) {
                style.opacity = this.expression();
            }
            else {
                this.fail(this.peek(), `I don't recognize "${String(this.peek().value)}" in this shape's style.`, "Use color, fill, stroke, or opacity.");
            }
        }
        return style;
    }
    optionalShapeName() {
        if (this.checkKind("identifier") && !this.isWord("at") && !this.isWord("from")) {
            return this.advance().value;
        }
        return this.generatedName(this.peek());
    }
    generatedName(token) {
        this.anonymousShape++;
        return `__shape_${token.line}_${token.column}_${this.anonymousShape}`;
    }
    expression(minPrecedence = 0, stopAtAttachedMinus = false, stopAtAttachedAt = false, stopAtAttachedDot = false) {
        const token = this.advance();
        let left;
        if (token.kind === "number") {
            left = { kind: "literal", value: token.value, ...this.location(token) };
        }
        else if (token.kind === "time") {
            left = { kind: "time", value: token.value, ...this.location(token) };
        }
        else if (token.kind === "frame") {
            left = { kind: "frame", value: token.value, ...this.location(token) };
        }
        else if (token.kind === "string" || token.kind === "color") {
            left = { kind: "literal", value: token.value, ...this.location(token) };
        }
        else if (token.kind === "identifier") {
            const word = String(token.value).toLowerCase();
            if (word === "true" || word === "false") {
                left = { kind: "literal", value: word === "true", ...this.location(token) };
            }
            else if (word === "not") {
                left = { kind: "unary", operator: "not", operand: this.expression(6), ...this.location(token) };
            }
            else if (this.checkValue("(")) {
                const call = this.callArguments(token.value);
                left = { kind: "call", name: call.name, arguments: call.arguments, ...this.location(token) };
            }
            else if (word === "mouse" && this.checkKind("identifier") &&
                ["x", "y"].includes(this.word())) {
                const axis = this.advance().value;
                left = { kind: "input", source: "mouse", axis, ...this.location(token) };
            }
            else if (word === "key" && this.checkKind("string")) {
                const key = this.advance().value;
                this.requireWord("is");
                this.requireWord("down");
                left = { kind: "input", source: "key", key, ...this.location(token) };
            }
            else {
                left = { kind: "identifier", name: token.value, ...this.location(token) };
            }
        }
        else if (token.kind === "operator" && ["-", "+"].includes(String(token.value))) {
            left = { kind: "unary", operator: token.value, operand: this.expression(6), ...this.location(token) };
        }
        else if (token.value === "(") {
            left = this.expression();
            this.requireValue(")");
        }
        else if (token.value === "[") {
            const elements = [];
            if (!this.checkValue("]")) {
                do {
                    elements.push(this.expression());
                } while (this.matchValue(","));
            }
            this.requireValue("]");
            left = { kind: "list", elements, ...this.location(token) };
        }
        else if (token.value === "{") {
            const fields = [];
            const names = new Set();
            if (!this.checkValue("}")) {
                do {
                    const field = this.identifier().value;
                    if (names.has(field))
                        this.fail(this.previous(), `The field "${field}" is declared more than once.`, "Give each record field a unique name.");
                    names.add(field);
                    this.requireValue(":");
                    fields.push({ name: field, value: this.expression() });
                } while (this.matchValue(","));
            }
            this.requireValue("}");
            left = { kind: "record", fields, ...this.location(token) };
        }
        else {
            this.fail(token, "Expected a number, name, or expression.", "Add a value here, such as 12, size, or random(0, 1).");
        }
        while (true) {
            if (!stopAtAttachedAt && this.matchWord("at")) {
                const index = this.expression(4, false, true, true);
                left = { kind: "index", target: left, index, ...this.location(token) };
            }
            else if (!stopAtAttachedDot && this.matchValue(".")) {
                const field = this.identifier().value;
                left = { kind: "field", target: left, field, ...this.location(token) };
            }
            else {
                break;
            }
        }
        while (true) {
            const operator = this.binaryOperator();
            const precedence = operator ? binaryPrecedence[operator] : undefined;
            const next = this.peek(1);
            if (operator === undefined || precedence === undefined || precedence < minPrecedence ||
                (stopAtAttachedMinus && operator === "-" && next.column === this.peek().column + 1))
                break;
            const resolvedOperator = operator;
            this.advance();
            const right = this.expression(precedence + 1);
            left = { kind: "binary", operator: resolvedOperator, left, right, ...this.location(token) };
        }
        return left;
    }
    callArguments(name) {
        if (name === undefined)
            name = this.advance().value;
        this.requireValue("(");
        const args = [];
        if (!this.checkValue(")")) {
            do {
                args.push(this.expression());
            } while (this.matchValue(","));
        }
        this.requireValue(")");
        return { name, arguments: args };
    }
    binaryOperator() {
        const token = this.peek();
        if (token.kind === "operator" && token.value in binaryPrecedence)
            return String(token.value);
        if (token.kind === "identifier" && ["and", "or"].includes(this.word()))
            return this.word();
        return undefined;
    }
    requireWord(value) {
        if (!this.matchWord(value)) {
            this.fail(this.peek(), `Expected "${value}".`, `Add "${value}" here to complete this statement.`);
        }
        return this.previous();
    }
    matchWord(value) {
        if (!this.isWord(value))
            return false;
        this.advance();
        return true;
    }
    isWord(value) {
        return this.checkKind("identifier") && this.word() === value;
    }
    word() {
        return String(this.peek().value).toLowerCase();
    }
    identifier() {
        return this.consumeKind("identifier", "Expected a name here.", "Use a name such as shape, size, or item.");
    }
    matchValue(value) {
        if (!this.checkValue(value))
            return false;
        this.advance();
        return true;
    }
    checkValue(value) {
        return this.peek().value === value;
    }
    requireValue(value) {
        if (!this.matchValue(value)) {
            this.fail(this.peek(), `Expected "${value}".`, `Add "${value}" here.`);
        }
        return this.previous();
    }
    consumeKind(kind, message, suggestion) {
        if (this.checkKind(kind))
            return this.advance();
        this.fail(this.peek(), message, suggestion);
    }
    checkKind(kind) {
        return this.peek().kind === kind;
    }
    skipNewlines() {
        while (this.checkKind("newline"))
            this.advance();
    }
    isBlockStop() {
        return this.isWord("end") || this.isWord("else");
    }
    isAtEnd() {
        return this.checkKind("eof");
    }
    peek(distance = 0) {
        return this.tokens[Math.min(this.current + distance, this.tokens.length - 1)];
    }
    previous() {
        return this.tokens[this.current - 1];
    }
    advance() {
        if (!this.isAtEnd())
            this.current++;
        return this.previous();
    }
    location(token) {
        return { line: token.line, column: token.column };
    }
    fail(token, message, suggestion) {
        throw new MotifError(message, token.line, token.column, suggestion, diagnosticCodes.parseSyntax);
    }
}
export function parse(source) {
    return new Parser(source).parse();
}
export function parseTokensRecovering(tokens) {
    return new Parser(tokens).parseRecovering();
}
