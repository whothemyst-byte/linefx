import { describe, expect, it } from "vitest";
import { createLspServer } from "../src/language/lsp.js";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const open = async (server: ReturnType<typeof createLspServer>, uri: string, text: string): Promise<void> => {
  await server.handle({ method: "textDocument/didOpen",
    params: { textDocument: { uri, text } } });
};

describe("LineFX LSP", () => {
  it("publishes compiler diagnostics for invalid source", () => {
    const server = createLspServer();
    const published = server.publishDiagnostics("file:///bad.lfx", "canvas 640\ncircle mark at center size");
    expect(published).toMatchObject({ uri: "file:///bad.lfx" });
    expect((published as { diagnostics: Array<{ code: string }> }).diagnostics.length).toBeGreaterThan(0);
  });

  it("publishes non-fatal deprecation warnings for legacy files and imports", () => {
    const server = createLspServer();
    const legacy = server.publishDiagnostics("file:///legacy.motif", "canvas 100 100");
    const legacyItems = (legacy as { diagnostics: Array<{ code: string; severity: number }> }).diagnostics;
    expect(legacyItems).toContainEqual(expect.objectContaining({ code: "LINEFX-W001", severity: 2 }));

    const importing = server.publishDiagnostics("file:///entry.lfx",
      'canvas 100 100\nimport { palette } from "./brand.motif"');
    const importItems = (importing as { diagnostics: Array<{ code: string; severity: number }> }).diagnostics;
    expect(importItems).toContainEqual(expect.objectContaining({ code: "LINEFX-W001", severity: 2 }));
  });

  it("offers keyword and built-in completion items", async () => {
    const server = createLspServer();
    const result = await server.handle({ method: "textDocument/completion", params: {} });
    const labels = (result as { items: Array<{ label: string }> }).items.map((item) => item.label);
    expect(labels).toContain("canvas");
    expect(labels).toContain("circle");
    expect(labels).toContain("scene");
    expect(labels).toContain("audio");
    expect(labels).toContain("random");
  });

  it("offers local declarations and workspace symbols in completion", async () => {
    const server = createLspServer();
    await open(server, "file:///open.lfx", "let localValue be 3\nfunction localFn(value)\n  return value\nend\n");
    await server.handle({ method: "initialize", params: {
      workspaceFolders: [{ uri: pathToFileURL(path.join(process.cwd(), "examples")).toString(), name: "examples" }],
    } });
    const result = await server.handle({ method: "textDocument/completion", params: {} });
    const labels = (result as { items: Array<{ label: string }> }).items.map((item) => item.label);
    expect(labels).toContain("localValue");
    expect(labels).toContain("localFn");
    expect(labels).toContain("sun");
    expect(labels).toContain("moon");
  });

  it("returns document symbols for shapes and functions", async () => {
    const server = createLspServer();
    const uri = "file:///symbols.lfx";
    await open(server, uri, "canvas 640 640\ncircle sun at center size 40\nfunction doubled(value)\n  return value * 2\nend\n");
    const result = await server.handle({ method: "textDocument/documentSymbol",
      params: { textDocument: { uri } } });
    const names = (result as Array<{ name: string }>).map((item) => item.name);
    expect(names).toContain("sun");
    expect(names).toContain("doubled");
  });

  it("returns workspace symbols from open documents and workspace folders", async () => {
    const server = createLspServer();
    const root = fs.mkdtempSync(path.join(process.cwd(), ".lsp-test-"));
    const file = path.join(root, "folder.lfx");
    fs.writeFileSync(file, "gradient workspaceGradient linear\n  stop coral at 0\nend\n");
    await open(server, "file:///open.lfx", "group openGroup\n  circle openShape at center size 10\nend\n");
    await server.handle({ method: "initialize", params: {
      workspaceFolders: [{ uri: pathToFileURL(root).toString(), name: "test" }],
    } });
    const result = await server.handle({ method: "workspace/symbol", params: { query: "" } });
    const names = (result as Array<{ name: string }>).map((item) => item.name);
    expect(names).toContain("openGroup");
    expect(names).toContain("openShape");
    expect(names).toContain("workspaceGradient");
    fs.rmSync(root, { recursive: true, force: true });
  });

  it("returns semantic tokens for static language categories", async () => {
    const server = createLspServer();
    const uri = "file:///semantic.lfx";
    await open(server, uri, "canvas 640 640 // comment\nlet name be \"hello\"\nlet color be \"#f08\"\n");
    const result = await server.handle({ method: "textDocument/semanticTokens/full",
      params: { textDocument: { uri } } });
    const data = (result as { data: number[] }).data;
    expect(data).toContain(0);
    expect(data).toContain(2);
    expect(data).toContain(4);
    expect(data).toContain(5);
    expect(data).toContain(3);
  });
});
