"use strict";

const vscode = require("vscode");
const { spawn } = require("node:child_process");
const path = require("node:path");
const fs = require("node:fs");

function serverPath(context) {
  const local = vscode.workspace.workspaceFolders?.map((folder) =>
    path.join(folder.uri.fsPath, "dist-cli", "tools", "lsp.js"))
    .find((candidate) => fs.existsSync(candidate));
  const bundled = path.join(context.extensionPath, "server", "dist-cli", "tools", "lsp.js");
  if (local) return local;
  if (fs.existsSync(bundled)) return bundled;
  throw new Error("LineFX LSP server not found. Build the LineFX project or reinstall the extension.");
}

function activate(context) {
  const output = vscode.window.createOutputChannel("LineFX Language Server");
  const child = spawn(process.execPath, [serverPath(context)], {
    stdio: ["pipe", "pipe", "pipe"],
  });
  const diagnostics = vscode.languages.createDiagnosticCollection("linefx");
  const pending = new Map();
  let nextId = 1;
  let buffer = Buffer.alloc(0);

  const write = (message) => {
    const body = Buffer.from(JSON.stringify(message));
    child.stdin.write(`Content-Length: ${body.length}\r\n\r\n`);
    child.stdin.write(body);
  };
  const request = (method, params) => new Promise((resolve, reject) => {
    const id = nextId++;
    pending.set(id, { resolve, reject });
    write({ jsonrpc: "2.0", id, method, params });
  });
  const notify = (method, params) => write({ jsonrpc: "2.0", method, params });

  child.stdout.on("data", (chunk) => {
    buffer = Buffer.concat([buffer, chunk]);
    while (true) {
      const headerEnd = buffer.indexOf("\r\n\r\n");
      if (headerEnd < 0) return;
      const header = buffer.slice(0, headerEnd).toString();
      const match = /Content-Length:\s*(\d+)/i.exec(header);
      if (!match) return;
      const length = Number(match[1]);
      const bodyStart = headerEnd + 4;
      if (buffer.length < bodyStart + length) return;
      const body = buffer.slice(bodyStart, bodyStart + length).toString();
      buffer = buffer.slice(bodyStart + length);
      const message = JSON.parse(body);
      if (message.id !== undefined && pending.has(message.id)) {
        const waiter = pending.get(message.id);
        pending.delete(message.id);
        if (message.error) waiter.reject(new Error(message.error.message));
        else waiter.resolve(message.result);
      } else if (message.method === "textDocument/publishDiagnostics") {
        const uri = vscode.Uri.parse(message.params.uri);
        const items = message.params.diagnostics.map((item) =>
          new vscode.Diagnostic(
            new vscode.Range(item.range.start.line, item.range.start.character,
              item.range.end.line, item.range.end.character),
            item.message,
            item.severity === 2 ? vscode.DiagnosticSeverity.Warning : vscode.DiagnosticSeverity.Error,
          ));
        diagnostics.set(uri, items);
      }
    }
  });
  child.stderr.on("data", (chunk) => output.append(chunk.toString()));
  child.on("error", (error) => output.appendLine(error.message));
  child.on("exit", (code) => output.appendLine(`LineFX LSP exited with code ${code}`));

  const ready = request("initialize", {
    processId: process.pid,
    rootUri: vscode.workspace.workspaceFolders?.[0]?.uri.toString() ?? null,
    workspaceFolders: (vscode.workspace.workspaceFolders ?? []).map((folder) => ({
      uri: folder.uri.toString(),
      name: folder.name,
    })),
    capabilities: {},
  }).then(() => notify("initialized", {}));

  const open = async (document) => {
    if (document.languageId !== "linefx") return;
    await ready;
    notify("textDocument/didOpen", {
      textDocument: {
        uri: document.uri.toString(),
        languageId: "linefx",
        version: document.version,
        text: document.getText(),
      },
    });
  };
  context.subscriptions.push(
    vscode.workspace.onDidOpenTextDocument(open),
    vscode.workspace.onDidChangeTextDocument(async (event) => {
      if (event.document.languageId !== "linefx") return;
      await ready;
      notify("textDocument/didChange", {
        textDocument: { uri: event.document.uri.toString(), version: event.document.version },
        contentChanges: [{ text: event.document.getText() }],
      });
    }),
    vscode.workspace.onDidCloseTextDocument(async (document) => {
      if (document.languageId === "linefx")
        await ready;
      if (document.languageId === "linefx")
        notify("textDocument/didClose", { textDocument: { uri: document.uri.toString() } });
    }),
    vscode.languages.registerHoverProvider("linefx", {
      provideHover: async (document, position) => {
        await ready;
        const result = await request("textDocument/hover", {
          textDocument: { uri: document.uri.toString() },
          position: { line: position.line, character: position.character },
        });
        if (!result) return undefined;
        return new vscode.Hover(result.contents.value);
      },
    }),
    vscode.languages.registerCompletionItemProvider("linefx", {
      provideCompletionItems: async (document, position) => {
        await ready;
        const result = await request("textDocument/completion", {
          textDocument: { uri: document.uri.toString() },
          position: { line: position.line, character: position.character },
        });
        return (result.items ?? []).map((item) => {
          const kind = item.kind === 14 ? vscode.CompletionItemKind.Keyword :
            item.kind === 6 ? vscode.CompletionItemKind.Variable :
              item.kind === 7 ? vscode.CompletionItemKind.Class :
                item.kind === 5 ? vscode.CompletionItemKind.Field :
                  vscode.CompletionItemKind.Function;
          return new vscode.CompletionItem(item.label, kind);
        });
      },
    }, " "),
    vscode.languages.registerDocumentSymbolProvider("linefx", {
      provideDocumentSymbols: async (document) => {
        await ready;
        const result = await request("textDocument/documentSymbol", {
          textDocument: { uri: document.uri.toString() },
        });
        return (result ?? []).map((item) => {
          const range = item.range;
          return new vscode.DocumentSymbol(item.name, "", item.kind,
            new vscode.Range(range.start.line, range.start.character,
              range.end.line, range.end.character),
            new vscode.Range(item.selectionRange.start.line, item.selectionRange.start.character,
              item.selectionRange.end.line, item.selectionRange.end.character));
        });
      },
    }),
    vscode.languages.registerDocumentSemanticTokensProvider("linefx", {
      provideDocumentSemanticTokens: async (document) => {
        await ready;
        const result = await request("textDocument/semanticTokens/full", {
          textDocument: { uri: document.uri.toString() },
        });
        return new vscode.SemanticTokens(new Uint32Array(result.data ?? []));
      },
    }, new vscode.SemanticTokensLegend(
      ["keyword", "builtin", "number", "color", "string", "comment"], [])),
    vscode.languages.registerDocumentFormattingEditProvider("linefx", {
      provideDocumentFormattingEdits: async (document) => {
        await ready;
        const result = await request("textDocument/formatting", {
          textDocument: { uri: document.uri.toString() },
          options: { tabSize: 2, insertSpaces: true },
        });
        return (result ?? []).map((edit) => new vscode.TextEdit(
          new vscode.Range(edit.range.start.line, edit.range.start.character,
            edit.range.end.line, edit.range.end.character), edit.newText));
      },
    }),
    diagnostics,
    output,
  );
  vscode.workspace.textDocuments.forEach(open);
  context.subscriptions.push({ dispose: () => child.kill() });
}

exports.activate = activate;
