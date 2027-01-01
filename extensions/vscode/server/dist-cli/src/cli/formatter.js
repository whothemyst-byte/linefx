import { lexRecovering } from "../compiler-core/lexer.js";
const blockOpeners = new Set([
    "if", "for", "repeat", "function", "component", "group",
    "sequence", "parallel", "loop", "gradient", "path",
]);
const splitComment = (line) => {
    let quote = false;
    let escaped = false;
    for (let index = 0; index < line.length - 1; index++) {
        const char = line[index];
        if (char === '"' && !escaped)
            quote = !quote;
        if (char === "\\" && quote)
            escaped = !escaped;
        else
            escaped = false;
        if (!quote && char === "/" && line[index + 1] === "/") {
            return { code: line.slice(0, index).trimEnd(), comment: line.slice(index).trim() };
        }
    }
    return { code: line.trimEnd(), comment: "" };
};
const word = (code) => code.match(/^([A-Za-z]+)/)?.[1]?.toLowerCase() ?? "";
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
const binaryOperator = (token, previous) => {
    if (token.kind === "identifier" &&
        (String(token.value).toLowerCase() === "and" || String(token.value).toLowerCase() === "or"))
        return true;
    if (token.kind !== "operator")
        return false;
    if (token.value !== "+" && token.value !== "-")
        return true;
    return Boolean(previous && previous.kind !== "operator" &&
        !["(", "[", "{", ":", ","].includes(String(previous.value)));
};
const reflow = (code, indent, comment) => {
    if (code.length + indent.length <= 88)
        return [`${indent}${code}${comment ? `  ${comment}` : ""}`];
    const output = [];
    let remaining = code;
    let lineIndent = indent;
    while (remaining.length + lineIndent.length > 88) {
        const lexed = lexRecovering(remaining);
        if (lexed.diagnostics.length)
            break;
        const candidates = lexed.tokens.filter((token, index) => binaryOperator(token, lexed.tokens[index - 1])).map((token) => token.column - 1);
        if (!candidates.length)
            break;
        const limit = 88 - lineIndent.length;
        const positions = candidates
            .filter((position) => position > 0 && position < remaining.length)
            .map((position) => remaining.slice(0, position).trimEnd().length)
            .filter((position) => position > 0);
        const within = positions.filter((position) => position <= limit);
        const breakAt = within.length ? within[within.length - 1] : positions[0];
        if (breakAt === undefined)
            break;
        const chunk = remaining.slice(0, breakAt).trimEnd();
        output.push(`${lineIndent}${chunk} \\`);
        remaining = remaining.slice(breakAt).trimStart();
        lineIndent = `${indent}  `;
    }
    output.push(`${lineIndent}${remaining}${comment ? `  ${comment}` : ""}`);
    return output;
};
export function formatLineFX(source) {
    const physical = source.replace(/\r\n?/g, "\n").split("\n");
    const inputLines = [];
    for (let index = 0; index < physical.length; index++) {
        let line = physical[index];
        while (index < physical.length - 1) {
            const backslash = continuation(line);
            if (backslash < 0)
                break;
            const next = physical[index + 1];
            line = `${line.slice(0, backslash).trimEnd()} ${next.trimStart()}`;
            index++;
        }
        inputLines.push(line);
    }
    const output = [];
    let depth = 0;
    let pendingBlank = false;
    for (const inputLine of inputLines) {
        const { code: rawCode, comment } = splitComment(inputLine);
        const code = rawCode.trim();
        if (!code && !comment) {
            pendingBlank = true;
            continue;
        }
        if (pendingBlank && output.length > 0)
            output.push("");
        pendingBlank = false;
        let lineCode = code;
        let inlineEnd = false;
        if (lineCode === "end" || lineCode.toLowerCase().endsWith(" end")) {
            inlineEnd = lineCode !== "end";
            lineCode = inlineEnd ? lineCode.slice(0, -4).trimEnd() : "";
            if (inlineEnd && lineCode) {
                const opener = word(lineCode);
                output.push(...reflow(lineCode, "  ".repeat(depth), ""));
                if (blockOpeners.has(opener))
                    depth++;
            }
            depth = Math.max(0, depth - 1);
            output.push(`${"  ".repeat(depth)}end`);
            if (comment)
                output[output.length - 1] += `  ${comment}`;
            continue;
        }
        const opener = word(lineCode);
        const isElse = opener === "else";
        if (isElse)
            depth = Math.max(0, depth - 1);
        const indent = "  ".repeat(isElse ? depth : depth);
        if (lineCode)
            output.push(...reflow(lineCode, indent, comment));
        else if (comment)
            output.push(`${indent}${comment}`);
        if (isElse)
            depth++;
        else if (blockOpeners.has(opener))
            depth++;
    }
    return `${output.join("\n")}\n`;
}
export const formatMotif = formatLineFX;
