import { describe, expect, it } from "vitest";
import { createLspServer } from "../src/language/lsp.js";

const open = async (server: ReturnType<typeof createLspServer>, uri: string, text: string): Promise<void> => {
  await server.handle({ method: "textDocument/didOpen",
    params: { textDocument: { uri, text } } });
};

describe("Motif LSP", () => {
  it("publishes compiler diagnostics for invalid source", () => {
    const server = createLspServer();
    const published = server.publishDiagnostics("file:///bad.motif", "canvas 640\ncircle mark at center size");
    expect(published).toMatchObject({ uri: "file:///bad.motif" });
    expect((published as { diagnostics: Array<{ code: string }> }).diagnostics.length).toBeGreaterThan(0);
  });

  it("offers keyword and built-in completion items", async () => {
    const server = createLspServer();
    const result = await server.handle({ method: "textDocument/completion", params: {} });
    const labels = (result as { items: Array<{ label: string }> }).items.map((item) => item.label);
    expect(labels).toContain("canvas");
    expect(labels).toContain("circle");
    expect(labels).toContain("random");
  });

  it("returns document symbols for shapes and functions", async () => {
    const server = createLspServer();
    const uri = "file:///symbols.motif";
    await open(server, uri, "canvas 640 640\ncircle sun at center size 40\nfunction doubled(value)\n  return value * 2\nend\n");
    const result = await server.handle({ method: "textDocument/documentSymbol",
      params: { textDocument: { uri } } });
    const names = (result as Array<{ name: string }>).map((item) => item.name);
    expect(names).toContain("sun");
    expect(names).toContain("doubled");
  });
});
