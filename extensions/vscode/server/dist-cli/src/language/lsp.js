import { compileSource, legacyExtensionWarning } from "../compiler-core/index.js";
import { formatLineFX } from "../cli/formatter.js";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
const keywords = [
    "canvas", "background", "seed", "let", "set", "add", "circle", "rect",
    "line", "polygon", "path", "text", "image", "move", "rotate", "scale",
    "animate", "sequence", "parallel", "loop", "group", "if", "else", "repeat",
    "for", "function", "call", "return", "component", "place", "import",
    "export", "gradient", "frame", "rate", "end", "forever", "times",
];
const builtins = [
    "sin", "cos", "tan", "sqrt", "abs", "floor", "ceil", "round", "min", "max",
    "random", "noise", "clamp", "lerp", "map", "length", "push", "pop",
];
const semanticTokenTypes = ["keyword", "builtin", "number", "color", "string", "comment"];
const semanticTokenLegend = { tokenTypes: semanticTokenTypes, tokenModifiers: [] };
const keywordSet = new Set(keywords);
const builtinSet = new Set(builtins);
const namedColors = new Set("aliceblue antiquewhite aqua aquamarine azure beige bisque black blanchedalmond blue blueviolet brown burlywood cadetblue chartreuse chocolate coral cornflowerblue cornsilk crimson cyan darkblue darkcyan darkgoldenrod darkgray darkgreen darkgrey darkkhaki darkmagenta darkolivegreen darkorange darkorchid darkred darksalmon darkseagreen darkslateblue darkslategray darkslategrey darkturquoise darkviolet deeppink deepskyblue dimgray dimgrey dodgerblue firebrick floralwhite forestgreen fuchsia gainsboro ghostwhite gold goldenrod gray green greenyellow grey honeydew hotpink indianred indigo ivory khaki lavender lavenderblush lawngreen lemonchiffon lightblue lightcoral lightcyan lightgoldenrodyellow lightgray lightgreen lightgrey lightpink lightsalmon lightseagreen lightskyblue lightslategray lightslategrey lightsteelblue lightyellow lime limegreen linen magenta maroon mediumaquamarine mediumblue mediumorchid mediumpurple mediumseagreen mediumslateblue mediumspringgreen mediumturquoise mediumvioletred midnightblue mintcream mistyrose moccasin navajowhite navy oldlace olive olivedrab orange orangered orchid palegoldenrod palegreen paleturquoise palevioletred papayawhip peachpuff peru pink plum powderblue purple rebeccapurple red rosybrown royalblue saddlebrown salmon sandybrown seagreen seashell sienna silver skyblue slateblue slategray slategrey snow springgreen steelblue tan teal thistle tomato turquoise violet wheat white whitesmoke yellow yellowgreen transparent".split(" "));
const hoverDocs = {
    canvas: "Declare the canvas width and height.",
    background: "Set the canvas background color.",
    circle: "Draw a circle at a position with a diameter.",
    rect: "Draw a rectangle at a position.",
    line: "Draw a line between two positions.",
    text: "Draw text at a position.",
    image: "Draw a local raster image.",
    animate: "Animate a shape property over a duration.",
    function: "Declare a reusable function.",
    component: "Declare a reusable component.",
    group: "Group statements under a named group.",
    sequence: "Run animations in sequence.",
    parallel: "Run animations in parallel.",
    loop: "Repeat a block forever or a fixed number of times.",
};
const position = (line, character) => ({ line, character });
const range = (line, start, end) => ({ start: position(line, start), end: position(line, end) });
const diagnostic = (code, line, column, message, suggestion, severity = 1) => ({ range: range(Math.max(0, line - 1), Math.max(0, column - 1), Math.max(0, column - 1)),
    severity, source: "linefx", code, message: `${message} Fix: ${suggestion}` });
const symbolKind = (kind) => kind === "function" ? 12 : kind === "component" ? 5 : kind === "group" ? 19 :
    kind === "let" ? 13 : kind === "gradient" ? 14 : 13;
const declarationKind = (kind) => kind === "shape" ? "shape" : kind;
const extractLocalSymbols = (source) => {
    const output = [];
    const add = (name, kind, line, start) => {
        if (/^(?:canvas|background|seed|let|set|add|circle|rect|line|polygon|path|text|image|move|rotate|scale|animate|sequence|parallel|loop|group|if|else|repeat|for|function|call|return|component|place|import|export|gradient|frame|rate|end|forever|times|at|size|from|to|be|with|linear|radial)$/.test(name))
            return;
        output.push({ name, kind: declarationKind(kind), line, start });
    };
    const lines = source.split(/\r?\n/);
    lines.forEach((text, line) => {
        const shape = /^\s*(circle|rect|line|polygon|path|text|image)\s+([A-Za-z_][A-Za-z0-9_]*)\b/.exec(text);
        if (shape && !/^\s*(circle|rect|line|polygon|path|text|image)\s+(?:at|size|from|to|fill|stroke|color)\b/.test(text))
            add(shape[2], "shape", line, text.indexOf(shape[2], shape.index + shape[0].length - shape[2].length));
        const letMatch = /^\s*let\s+([A-Za-z_][A-Za-z0-9_]*)\s+be\b/.exec(text);
        if (letMatch)
            add(letMatch[1], "let", line, text.indexOf(letMatch[1]));
        const functionMatch = /^\s*function\s+([A-Za-z_][A-Za-z0-9_]*)\s*\(/.exec(text);
        if (functionMatch)
            add(functionMatch[1], "function", line, text.indexOf(functionMatch[1]));
        const componentMatch = /^\s*component\s+([A-Za-z_][A-Za-z0-9_]*)\s*\(/.exec(text);
        if (componentMatch)
            add(componentMatch[1], "component", line, text.indexOf(componentMatch[1]));
        const groupMatch = /^\s*group\s+([A-Za-z_][A-Za-z0-9_]*)\b/.exec(text);
        if (groupMatch)
            add(groupMatch[1], "group", line, text.indexOf(groupMatch[1]));
        const gradientMatch = /^\s*gradient\s+([A-Za-z_][A-Za-z0-9_]*)\s+(?:linear|radial)\b/.exec(text);
        if (gradientMatch)
            add(gradientMatch[1], "gradient", line, text.indexOf(gradientMatch[1]));
        const forMatch = /^\s*for\s+([A-Za-z_][A-Za-z0-9_]*)\s+in\b/.exec(text);
        if (forMatch)
            add(forMatch[1], "local", line, text.indexOf(forMatch[1]));
    });
    return output;
};
const localSymbolRange = (item) => range(item.line, item.start, item.start + item.name.length);
const localCompletionKind = (kind) => kind === "function" ? 3 : kind === "component" ? 7 : kind === "group" ? 5 : 6;
const semanticTokensFor = (source) => {
    const data = [];
    let previousLine = 0;
    let previousStart = 0;
    const add = (line, start, length, type) => {
        data.push(line - previousLine, line === previousLine ? start - previousStart : start, length, type, 0);
        previousLine = line;
        previousStart = start;
    };
    source.split(/\r?\n/).forEach((text, line) => {
        let offset = 0;
        while (offset < text.length) {
            if (text.startsWith("//", offset)) {
                add(line, offset, text.length - offset, 5);
                break;
            }
            const quote = text[offset];
            if (quote === "\"" || quote === "'") {
                let end = offset + 1;
                while (end < text.length && text[end] !== quote) {
                    if (text[end] === "\\" && end + 1 < text.length)
                        end++;
                    end++;
                }
                if (end < text.length)
                    end++;
                const raw = text.slice(offset, end);
                const quotedColor = quote === "\"" &&
                    /^#[0-9A-Fa-f]{3}(?:[0-9A-Fa-f]{3})?$/.test(raw.slice(1, -1));
                add(line, offset, end - offset, quotedColor ? 3 : 4);
                offset = end;
                continue;
            }
            const rest = text.slice(offset);
            const color = /^#[0-9A-Fa-f]{3}(?:[0-9A-Fa-f]{3})?\b/.exec(rest);
            if (color) {
                add(line, offset, color[0].length, 3);
                offset += color[0].length;
                continue;
            }
            const number = /^(?:\d+(?:\.\d*)?|\.\d+)(?:ms|s|f)?/.exec(rest);
            if (number) {
                add(line, offset, number[0].length, 2);
                offset += number[0].length;
                continue;
            }
            const identifier = /^[A-Za-z_][A-Za-z0-9_]*/.exec(rest);
            if (identifier) {
                const word = identifier[0];
                const type = keywordSet.has(word.toLowerCase()) ? 0 : builtinSet.has(word) ? 1 :
                    namedColors.has(word.toLowerCase()) ? 3 : -1;
                if (type >= 0)
                    add(line, offset, word.length, type);
                offset += word.length;
                continue;
            }
            offset++;
        }
    });
    return data;
};
const symbolsFrom = (statements, source) => {
    const output = [];
    const add = (statement, name, kind) => {
        const line = Math.max(0, statement.line - 1);
        const text = source.split(/\r?\n/)[line] ?? "";
        const start = Math.max(0, text.indexOf(name));
        output.push({ name, kind: symbolKind(kind), range: range(line, start, start + name.length),
            selectionRange: range(line, start, start + name.length) });
    };
    const visit = (statement) => {
        if ("name" in statement && statement.name &&
            ["circle", "rect", "line", "polygon", "path", "text", "image", "group",
                "let", "gradient", "function", "component", "place"].includes(statement.kind)) {
            add(statement, statement.name, statement.kind);
        }
        if (statement.kind === "function" || statement.kind === "component" ||
            statement.kind === "group" || statement.kind === "if" ||
            statement.kind === "repeat" || statement.kind === "for" ||
            statement.kind === "sequence" || statement.kind === "parallel" ||
            statement.kind === "loop") {
            const body = statement.kind === "if" ? [...statement.consequent, ...statement.alternate] :
                "body" in statement ? statement.body : [];
            for (const child of body)
                visit(child);
        }
    };
    for (const statement of statements)
        visit(statement);
    return output;
};
export function createLspServer() {
    const documents = new Map();
    const workspaceFiles = new Map();
    const workspaceRoots = new Map();
    const indexWorkspaceFolder = (folderUri) => {
        let root;
        try {
            if (!folderUri.startsWith("file:"))
                return;
            root = fs.realpathSync(fileURLToPath(folderUri));
        }
        catch {
            return;
        }
        workspaceRoots.set(folderUri, root);
        const visit = (dir) => {
            let entries;
            try {
                entries = fs.readdirSync(dir, { withFileTypes: true });
            }
            catch {
                return;
            }
            for (const entry of entries) {
                const full = path.join(dir, entry.name);
                if (entry.isSymbolicLink())
                    continue;
                if (entry.isDirectory()) {
                    if (!["node_modules", ".git", "dist", "dist-cli"].includes(entry.name))
                        visit(full);
                }
                else if (entry.isFile() && /\.(?:lfx|motif)$/i.test(entry.name)) {
                    try {
                        const real = fs.realpathSync(full);
                        if (real !== root && !real.startsWith(root + path.sep))
                            continue;
                        workspaceFiles.set(pathToFileURL(real).toString(), fs.readFileSync(real, "utf8"));
                    }
                    catch {
                        // Unreadable workspace files are ignored.
                    }
                }
            }
        };
        visit(root);
    };
    const workspaceSymbolEntries = () => {
        const entries = new Map();
        for (const [uri, source] of workspaceFiles) {
            const result = compileSource(source, uri);
            const symbols = result.ok ? symbolsFrom(result.program.statements, source) :
                extractLocalSymbols(source).map((item) => ({
                    name: item.name, kind: symbolKind(item.kind), range: localSymbolRange(item),
                    selectionRange: localSymbolRange(item),
                }));
            for (const symbol of symbols) {
                const item = symbol;
                const location = { uri, range: item.range };
                entries.set(`${uri}:${String(item.name)}`, { name: item.name, kind: item.kind, location });
            }
        }
        for (const [uri, source] of documents) {
            const result = compileSource(source, uri);
            const symbols = result.ok ? symbolsFrom(result.program.statements, source) :
                extractLocalSymbols(source).map((item) => ({
                    name: item.name, kind: symbolKind(item.kind), range: localSymbolRange(item),
                    selectionRange: localSymbolRange(item),
                }));
            for (const symbol of symbols) {
                const item = symbol;
                entries.set(`${uri}:${String(item.name)}`, {
                    name: item.name, kind: item.kind, location: { uri, range: item.range },
                });
            }
        }
        return [...entries.values()];
    };
    const publishDiagnostics = (uri, source) => {
        const result = compileSource(source, uri);
        const items = result.ok ? [] : result.diagnostics.map((item) => diagnostic(item.code, item.line, item.column, item.message, item.suggestion));
        const deprecatedFile = legacyExtensionWarning(uri);
        if (deprecatedFile) {
            items.push(diagnostic(deprecatedFile.code, deprecatedFile.line, deprecatedFile.column, deprecatedFile.message, deprecatedFile.suggestion, 2));
        }
        const seenImports = new Set();
        const legacyImport = /\bfrom\s+"([^"]+\.motif)"/gi;
        for (const match of source.matchAll(legacyImport)) {
            const specifier = match[1];
            if (seenImports.has(specifier))
                continue;
            seenImports.add(specifier);
            const index = match.index ?? 0;
            const preceding = source.slice(0, index);
            const line = preceding.split(/\r?\n/).length;
            const column = index - preceding.lastIndexOf("\n");
            items.push(diagnostic("LINEFX-W001", line, column, `The imported module "${specifier}" uses the deprecated .motif extension.`, "Rename the module to .lfx and update this import.", 2));
        }
        return { uri, diagnostics: items };
    };
    const handle = async (request) => {
        const method = String(request.method);
        const params = (request.params ?? {});
        if (method === "initialize") {
            const folders = params.workspaceFolders;
            const fallback = params.rootUri;
            const uris = folders?.map((folder) => String(folder.uri)) ??
                (fallback ? [fallback] : []);
            for (const uri of uris)
                indexWorkspaceFolder(uri);
            return {
                capabilities: {
                    textDocumentSync: 1,
                    hoverProvider: true,
                    completionProvider: { triggerCharacters: [" "] },
                    documentSymbolProvider: true,
                    documentFormattingProvider: true,
                    workspaceSymbolProvider: true,
                    semanticTokensProvider: { legend: semanticTokenLegend, full: true },
                },
            };
        }
        if (method === "textDocument/didOpen") {
            const textDocument = params.textDocument;
            documents.set(String(textDocument.uri), String(textDocument.text));
            return null;
        }
        if (method === "textDocument/didChange") {
            const textDocument = params.textDocument;
            const changes = params.contentChanges;
            const text = changes[changes.length - 1].text;
            documents.set(String(textDocument.uri), String(text));
            return null;
        }
        if (method === "textDocument/didClose") {
            const textDocument = params.textDocument;
            documents.delete(String(textDocument.uri));
            return null;
        }
        if (method === "textDocument/hover") {
            const textDocument = params.textDocument;
            const source = documents.get(String(textDocument.uri)) ?? "";
            const pos = params.position;
            const line = source.split(/\r?\n/)[Number(pos.line)] ?? "";
            const character = Number(pos.character);
            const left = line.slice(0, character);
            const word = left.match(/([A-Za-z][A-Za-z ]*)$/)?.[1]?.trim().toLowerCase() ?? "";
            const doc = hoverDocs[word];
            return doc ? { contents: { kind: "markdown", value: doc } } : null;
        }
        if (method === "textDocument/completion") {
            const items = [...keywords, ...builtins].map((label) => ({
                label, kind: keywords.includes(label) ? 14 : 3,
                detail: keywords.includes(label) ? "LineFX keyword" : "LineFX built-in",
            }));
            const local = new Map();
            for (const source of documents.values())
                for (const symbol of extractLocalSymbols(source))
                    local.set(symbol.name, { kind: symbol.kind });
            for (const symbol of workspaceSymbolEntries()) {
                const item = symbol;
                local.set(String(item.name), { kind: "local" });
            }
            for (const [label, detail] of local)
                items.push({ label, kind: localCompletionKind(detail.kind),
                    detail: detail.kind === "local" ? "Workspace symbol" : "LineFX local symbol" });
            return { isIncomplete: false, items };
        }
        if (method === "workspace/symbol") {
            const query = String((params.query ?? "")).toLowerCase();
            return workspaceSymbolEntries().filter((symbol) => String(symbol.name).toLowerCase().includes(query));
        }
        if (method === "textDocument/semanticTokens/full") {
            const textDocument = params.textDocument;
            const source = documents.get(String(textDocument.uri)) ?? "";
            return { data: semanticTokensFor(source) };
        }
        if (method === "textDocument/documentSymbol") {
            const textDocument = params.textDocument;
            const uri = String(textDocument.uri);
            const source = documents.get(uri) ?? "";
            const result = compileSource(source, uri);
            if (!result.ok)
                return [];
            return symbolsFrom(result.program.statements, source);
        }
        if (method === "textDocument/formatting") {
            const textDocument = params.textDocument;
            const source = documents.get(String(textDocument.uri)) ?? "";
            const formatted = formatLineFX(source);
            if (formatted === source)
                return [];
            const lines = source.split(/\r?\n/);
            const last = lines[lines.length - 1] ?? "";
            return [{ range: { start: position(0, 0), end: position(lines.length - 1, last.length) },
                    newText: formatted }];
        }
        if (method === "shutdown")
            return null;
        return null;
    };
    return { handle, documents, publishDiagnostics };
}
export function startLspServer() {
    const server = createLspServer();
    const output = process.stdout;
    const write = (message) => {
        const body = JSON.stringify(message);
        output.write(`Content-Length: ${Buffer.byteLength(body)}\r\n\r\n${body}`);
    };
    let buffer = Buffer.alloc(0);
    process.stdin.on("data", (chunk) => {
        buffer = Buffer.concat([buffer, chunk]);
        while (true) {
            const headerEnd = buffer.indexOf("\r\n\r\n");
            if (headerEnd < 0)
                return;
            const header = buffer.subarray(0, headerEnd).toString();
            const match = /Content-Length:\s*(\d+)/i.exec(header);
            if (!match)
                return;
            const contentLength = Number(match[1]);
            const bodyStart = headerEnd + 4;
            if (buffer.length < bodyStart + contentLength)
                return;
            const body = buffer.subarray(bodyStart, bodyStart + contentLength).toString();
            buffer = buffer.subarray(bodyStart + contentLength);
            const request = JSON.parse(body);
            Promise.resolve(server.handle(request)).then((result) => {
                if (request.id !== undefined)
                    write({ jsonrpc: "2.0", id: request.id, result: result });
                if (request.method === "textDocument/didOpen" || request.method === "textDocument/didChange") {
                    const params = request.params;
                    const textDocument = params.textDocument;
                    const uri = String(textDocument.uri);
                    const source = server.documents.get(uri) ?? "";
                    write({ jsonrpc: "2.0", method: "textDocument/publishDiagnostics",
                        params: server.publishDiagnostics(uri, source) });
                }
            });
        }
    });
}
