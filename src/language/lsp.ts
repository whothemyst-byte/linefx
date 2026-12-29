import { compileSource } from "../compiler-core/index.js";
import type { Program, Statement } from "../compiler-core/ast.js";
import { formatMotif } from "../cli/formatter.js";

type Json = null | boolean | number | string | Json[] | { [key: string]: Json };
type Handler = (request: Record<string, Json>) => unknown | Promise<unknown>;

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
const hoverDocs: Record<string, string> = {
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

const position = (line: number, character: number): Json => ({ line, character });
const range = (line: number, start: number, end: number): Json =>
  ({ start: position(line, start), end: position(line, end) });

const diagnostic = (code: string, line: number, column: number, message: string, suggestion: string): Json =>
  ({ range: range(Math.max(0, line - 1), Math.max(0, column - 1), Math.max(0, column - 1)),
    severity: 1, source: "motif", code, message: `${message} Fix: ${suggestion}` });

const symbolKind = (kind: string): number =>
  kind === "function" ? 12 : kind === "component" ? 5 : kind === "group" ? 19 :
    kind === "let" ? 13 : kind === "gradient" ? 14 : 13;

const symbolsFrom = (statements: Statement[], source: string): Json[] => {
  const output: Json[] = [];
  const add = (statement: Statement, name: string, kind: string): void => {
    const line = Math.max(0, statement.line - 1);
    const text = source.split(/\r?\n/)[line] ?? "";
    const start = Math.max(0, text.indexOf(name));
    output.push({ name, kind: symbolKind(kind), range: range(line, start, start + name.length),
      selectionRange: range(line, start, start + name.length) });
  };
  const visit = (statement: Statement): void => {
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
      for (const child of body) visit(child);
    }
  };
  for (const statement of statements) visit(statement);
  return output;
};

export function createLspServer(): {
  handle: Handler;
  documents: Map<string, string>;
  publishDiagnostics: (uri: string, source: string) => Json;
} {
  const documents = new Map<string, string>();
  const publishDiagnostics = (uri: string, source: string): Json => {
    const result = compileSource(source, uri);
    const items = result.ok ? [] : result.diagnostics.map((item) =>
      diagnostic(item.code, item.line, item.column, item.message, item.suggestion));
    return { uri, diagnostics: items };
  };
  const handle: Handler = async (request: Record<string, Json>) => {
    const method = String(request.method);
    const params = (request.params ?? {}) as Record<string, Json>;
    if (method === "initialize") return {
      capabilities: {
        textDocumentSync: 1,
        hoverProvider: true,
        completionProvider: { triggerCharacters: [" "] },
        documentSymbolProvider: true,
        documentFormattingProvider: true,
      },
    };
    if (method === "textDocument/didOpen") {
      const textDocument = params.textDocument as Record<string, Json>;
      documents.set(String(textDocument.uri), String(textDocument.text));
      return null;
    }
    if (method === "textDocument/didChange") {
      const textDocument = params.textDocument as Record<string, Json>;
      const changes = params.contentChanges as Json[];
      const text = (changes[changes.length - 1] as Record<string, Json>).text;
      documents.set(String(textDocument.uri), String(text));
      return null;
    }
    if (method === "textDocument/didClose") {
      const textDocument = params.textDocument as Record<string, Json>;
      documents.delete(String(textDocument.uri));
      return null;
    }
    if (method === "textDocument/hover") {
      const textDocument = params.textDocument as Record<string, Json>;
      const source = documents.get(String(textDocument.uri)) ?? "";
      const pos = params.position as Record<string, Json>;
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
        detail: keywords.includes(label) ? "Motif keyword" : "Motif built-in",
      }));
      return { isIncomplete: false, items };
    }
    if (method === "textDocument/documentSymbol") {
      const textDocument = params.textDocument as Record<string, Json>;
      const uri = String(textDocument.uri);
      const source = documents.get(uri) ?? "";
      const result = compileSource(source, uri);
      if (!result.ok) return [];
      return symbolsFrom(result.program.statements, source);
    }
    if (method === "textDocument/formatting") {
      const textDocument = params.textDocument as Record<string, Json>;
      const source = documents.get(String(textDocument.uri)) ?? "";
      const formatted = formatMotif(source);
      if (formatted === source) return [];
      const lines = source.split(/\r?\n/);
      const last = lines[lines.length - 1] ?? "";
      return [{ range: { start: position(0, 0), end: position(lines.length - 1, last.length) },
        newText: formatted }];
    }
    if (method === "shutdown") return null;
    return null;
  };
  return { handle, documents, publishDiagnostics };
}

export function startLspServer(): void {
  const server = createLspServer();
  const output = process.stdout;
  const write = (message: Json): void => {
    const body = JSON.stringify(message);
    output.write(`Content-Length: ${Buffer.byteLength(body)}\r\n\r\n${body}`);
  };
  let buffer = Buffer.alloc(0);
  process.stdin.on("data", (chunk: Buffer) => {
    buffer = Buffer.concat([buffer, chunk]);
    while (true) {
      const headerEnd = buffer.indexOf("\r\n\r\n");
      if (headerEnd < 0) return;
      const header = buffer.subarray(0, headerEnd).toString();
      const match = /Content-Length:\s*(\d+)/i.exec(header);
      if (!match) return;
      const contentLength = Number(match[1]);
      const bodyStart = headerEnd + 4;
      if (buffer.length < bodyStart + contentLength) return;
      const body = buffer.subarray(bodyStart, bodyStart + contentLength).toString();
      buffer = buffer.subarray(bodyStart + contentLength);
      const request = JSON.parse(body) as Record<string, Json>;
      Promise.resolve(server.handle(request)).then((result) => {
        if (request.id !== undefined) write({ jsonrpc: "2.0", id: request.id, result: result as Json });
        if (request.method === "textDocument/didOpen" || request.method === "textDocument/didChange") {
          const params = request.params as Record<string, Json>;
          const textDocument = params.textDocument as Record<string, Json>;
          const uri = String(textDocument.uri);
          const source = server.documents.get(uri) ?? "";
          write({ jsonrpc: "2.0", method: "textDocument/publishDiagnostics",
            params: server.publishDiagnostics(uri, source) });
        }
      });
    }
  });
}
