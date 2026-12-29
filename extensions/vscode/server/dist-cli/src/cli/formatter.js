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
export function formatMotif(source) {
    const inputLines = source.replace(/\r\n?/g, "\n").split("\n");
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
                output.push(`${"  ".repeat(depth)}${lineCode}`);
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
            output.push(`${indent}${lineCode}`);
        if (comment) {
            if (lineCode)
                output[output.length - 1] += `  ${comment}`;
            else
                output.push(`${indent}${comment}`);
        }
        if (isElse)
            depth++;
        else if (blockOpeners.has(opener))
            depth++;
    }
    return `${output.join("\n")}\n`;
}
