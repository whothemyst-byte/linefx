import { diagnosticCodes, LineFXError } from "./errors.js";
const isDigit = (char) => char !== undefined && char >= "0" && char <= "9";
const isIdentifierStart = (char) => char !== undefined && /[A-Za-z_]/.test(char);
const isIdentifierPart = (char) => char !== undefined && /[A-Za-z0-9_]/.test(char);
export function lex(source) {
    const tokens = [];
    let offset = 0;
    let line = 1;
    let column = 1;
    const current = () => source[offset];
    const peek = (distance = 1) => source[offset + distance];
    const advance = () => {
        const char = source[offset++];
        if (char === "\n") {
            line++;
            column = 1;
        }
        else {
            column++;
        }
        return char;
    };
    const add = (kind, value, tokenLine = line, tokenColumn = column) => {
        tokens.push({ kind, value, line: tokenLine, column: tokenColumn });
    };
    while (offset < source.length) {
        const char = current();
        if (char === " " || char === "\t" || char === "\f") {
            advance();
            continue;
        }
        if (char === "\r" || char === "\n") {
            const tokenLine = line;
            const tokenColumn = column;
            if (char === "\r") {
                advance();
                if (current() === "\n")
                    advance();
                else {
                    line++;
                    column = 1;
                }
            }
            else {
                advance();
            }
            add("newline", "\n", tokenLine, tokenColumn);
            continue;
        }
        if (char === "/" && peek() === "/") {
            while (current() !== undefined && current() !== "\n" && current() !== "\r") {
                advance();
            }
            continue;
        }
        const tokenLine = line;
        const tokenColumn = column;
        if (isDigit(char) || (char === "." && isDigit(peek()))) {
            let raw = "";
            while (isDigit(current()))
                raw += advance();
            if (current() === "." && isDigit(peek())) {
                raw += advance();
                while (isDigit(current()))
                    raw += advance();
            }
            if ((current() === "e" || current() === "E") &&
                (isDigit(peek()) || ((peek() === "+" || peek() === "-") && isDigit(peek(2))))) {
                raw += advance();
                if (current() === "+" || current() === "-")
                    raw += advance();
                while (isDigit(current()))
                    raw += advance();
            }
            const numericValue = Number(raw);
            if (!Number.isFinite(numericValue)) {
                throw new LineFXError("This number is outside the supported range.", tokenLine, tokenColumn, "Use a finite number.", diagnosticCodes.lexNumberRange);
            }
            const unitStart = offset;
            let unit = "";
            while (/[A-Za-z]/.test(current() ?? ""))
                unit += advance();
            if (unit === "s" || unit === "ms") {
                add("time", numericValue * (unit === "s" ? 1000 : 1), tokenLine, tokenColumn);
            }
            else if (unit === "frames") {
                add("frame", numericValue, tokenLine, tokenColumn);
            }
            else if (unit) {
                throw new LineFXError(`Unknown number suffix "${unit}".`, tokenLine, tokenColumn, 'Use "s" or "ms" for time, "frames" for frame duration, or remove the suffix.', diagnosticCodes.lexSuffix);
            }
            else if (/^[\t ]+frames\b/.test(source.slice(offset))) {
                while (current() === " " || current() === "\t")
                    advance();
                while (/[A-Za-z]/.test(current() ?? ""))
                    advance();
                add("frame", numericValue, tokenLine, tokenColumn);
            }
            else {
                offset = unitStart;
                add("number", numericValue, tokenLine, tokenColumn);
            }
            continue;
        }
        if (isIdentifierStart(char)) {
            let value = "";
            while (isIdentifierPart(current()))
                value += advance();
            add("identifier", value, tokenLine, tokenColumn);
            continue;
        }
        if (char === "#") {
            let value = advance();
            while (/[A-Fa-f0-9]/.test(current() ?? ""))
                value += advance();
            if (!/^#(?:[A-Fa-f0-9]{3}|[A-Fa-f0-9]{6})$/.test(value)) {
                throw new LineFXError("This hex color is incomplete or invalid.", tokenLine, tokenColumn, "Use a 3- or 6-digit hex color, such as #f08 or #ff0088.", diagnosticCodes.lexColor);
            }
            add("color", value, tokenLine, tokenColumn);
            continue;
        }
        if (char === '"') {
            advance();
            let value = "";
            while (current() !== undefined && current() !== '"' && current() !== "\n" && current() !== "\r") {
                if (current() === "\\") {
                    advance();
                    const escape = current();
                    if (escape === undefined || !['"', "\\", "n", "t"].includes(escape)) {
                        throw new LineFXError("This string has an unsupported escape.", line, column, 'Use \\" for a quote, \\\\ for a backslash, \\n for a new line, or \\t for a tab.', diagnosticCodes.lexEscape);
                    }
                    advance();
                    value += escape === "n" ? "\n" : escape === "t" ? "\t" : escape;
                }
                else {
                    value += advance();
                }
            }
            if (current() !== '"') {
                throw new LineFXError("This string is missing its closing quote.", tokenLine, tokenColumn, "Add a closing double quote before the end of the line.", diagnosticCodes.lexString);
            }
            advance();
            add("string", value, tokenLine, tokenColumn);
            continue;
        }
        if ("+-*/%<>!=".includes(char)) {
            let value = advance();
            if ((value === "=" || value === "!" || value === "<" || value === ">") && current() === "=") {
                value += advance();
            }
            if (value === "!") {
                throw new LineFXError('Use "not" for boolean negation.', tokenLine, tokenColumn, 'Write "not" instead of "!".', diagnosticCodes.lexOperator);
            }
            add("operator", value, tokenLine, tokenColumn);
            continue;
        }
        if ("=(),[]{}:.".includes(char)) {
            add("punctuation", advance(), tokenLine, tokenColumn);
            continue;
        }
        throw new LineFXError(`Unexpected character "${char}".`, tokenLine, tokenColumn, "Remove it or replace it with a LineFX keyword.", diagnosticCodes.lexCharacter);
    }
    add("eof", "", line, column);
    return tokens;
}
export function lexRecovering(source) {
    const lines = source.split(/\r\n|\r|\n/);
    const tokens = [];
    const diagnostics = [];
    const continuation = (line) => {
        let quote = false;
        let escaped = false;
        let comment = false;
        let lastNonSpace = -1;
        for (let index = 0; index < line.length; index++) {
            const char = line[index];
            if (!quote && !comment && char === "/" && line[index + 1] === "/")
                comment = true;
            if (!comment && char === '"' && !escaped)
                quote = !quote;
            if (!comment && quote && char === "\\" && !escaped)
                escaped = true;
            else
                escaped = false;
            if (!comment && !quote && !/\s/.test(char))
                lastNonSpace = index;
        }
        return !comment && !quote && line[lastNonSpace] === "\\" ? lastNonSpace : -1;
    };
    const lexLine = (line, lineNumber) => {
        try {
            tokens.push(...lex(line).filter((token) => token.kind !== "eof")
                .map((token) => ({ ...token, line: lineNumber })));
        }
        catch (error) {
            if (!(error instanceof LineFXError))
                throw error;
            diagnostics.push({
                code: error.code,
                line: lineNumber - 1 + error.line,
                column: error.column,
                message: error.message,
                suggestion: error.suggestion,
            });
        }
    };
    let index = 0;
    while (index < lines.length) {
        let groupEnd = index;
        while (index < lines.length) {
            const line = lines[index];
            const backslash = continuation(line);
            const hasNext = index < lines.length - 1;
            const continued = backslash >= 0 && hasNext;
            const lexText = continued ? line.slice(0, backslash) : line;
            lexLine(lexText, index + 1);
            groupEnd = index;
            if (!continued)
                break;
            index++;
        }
        if (index < lines.length - 1) {
            const newlineLine = lines[groupEnd];
            tokens.push({ kind: "newline", value: "\n", line: groupEnd + 1,
                column: newlineLine.length + 1 });
        }
        index++;
    }
    tokens.push({
        kind: "eof",
        value: "",
        line: lines.length,
        column: lines[lines.length - 1].length + 1,
    });
    return { tokens, diagnostics };
}
