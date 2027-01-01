const base64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
function encodeVlq(value) {
    let encoded = value < 0 ? ((-value) << 1) | 1 : value << 1;
    let output = "";
    do {
        let digit = encoded & 31;
        encoded >>>= 5;
        if (encoded > 0)
            digit |= 32;
        output += base64[digit];
    } while (encoded > 0);
    return output;
}
function escapeJson(value) {
    return JSON.stringify(value).replace(/[<>&]/g, (character) => ({
        "<": "\\u003c",
        ">": "\\u003e",
        "&": "\\u0026",
    })[character]);
}
export function generateProgram(ir) {
    const prefix = "const __linefxProgram = ";
    let code = prefix;
    let generatedLine = 0;
    let generatedColumn = prefix.length;
    const lines = [];
    const nodes = [...ir.nodes];
    let nodeIndex = 0;
    const append = (text) => {
        code += text;
        const lastNewline = text.lastIndexOf("\n");
        if (lastNewline >= 0) {
            generatedLine += (text.match(/\n/g) ?? []).length;
            generatedColumn = text.length - lastNewline - 1;
        }
        else {
            generatedColumn += text.length;
        }
    };
    const indent = (depth) => "  ".repeat(depth);
    const emit = (value, depth) => {
        if (value === null || typeof value !== "object") {
            append(typeof value === "string" ? escapeJson(value) : JSON.stringify(value) ?? "null");
            return;
        }
        if (Array.isArray(value)) {
            append("[");
            if (value.length > 0) {
                append("\n");
                value.forEach((item, index) => {
                    append(indent(depth + 1));
                    emit(item, depth + 1);
                    if (index < value.length - 1)
                        append(",");
                    append("\n");
                });
                append(indent(depth));
            }
            append("]");
            return;
        }
        const record = value;
        const entries = Object.entries(record).filter(([, item]) => item !== undefined);
        if (typeof record.kind === "string" && typeof record.line === "number" &&
            typeof record.column === "number") {
            const sourceNode = nodes[nodeIndex++];
            if (sourceNode) {
                const segments = lines[generatedLine] ?? [];
                segments.push([generatedColumn, 0, sourceNode.line - 1, sourceNode.column - 1]);
                lines[generatedLine] = segments;
            }
        }
        append("{");
        if (entries.length > 0) {
            append("\n");
            entries.forEach(([key, item], index) => {
                append(indent(depth + 1));
                append(`${escapeJson(key)}: `);
                emit(item, depth + 1);
                if (index < entries.length - 1)
                    append(",");
                append("\n");
            });
            append(indent(depth));
        }
        append("}");
    };
    emit(ir.ast, 0);
    append(";\n");
    let previousSource = 0;
    let previousOriginalLine = 0;
    let previousOriginalColumn = 0;
    const mappings = lines.map((segments) => {
        let previousGeneratedColumn = 0;
        return segments.map(([generated, source, originalLine, originalColumn]) => {
            const segment = [
                encodeVlq(generated - previousGeneratedColumn),
                encodeVlq(source - previousSource),
                encodeVlq(originalLine - previousOriginalLine),
                encodeVlq(originalColumn - previousOriginalColumn),
            ].join("");
            previousGeneratedColumn = generated;
            previousSource = source;
            previousOriginalLine = originalLine;
            previousOriginalColumn = originalColumn;
            return segment;
        }).join(",");
    }).join(";");
    return {
        code,
        sourceMap: {
            version: 3,
            file: `${ir.sourceName}.js`,
            sources: [ir.sourceName],
            sourcesContent: [ir.sourceText],
            names: [],
            mappings,
        },
    };
}
