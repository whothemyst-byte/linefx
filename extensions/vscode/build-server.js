"use strict";
const fs = require("node:fs");
const path = require("node:path");
const source = path.resolve(__dirname, "..", "..", "dist-cli");
const target = path.join(__dirname, "server", "dist-cli");
if (!fs.existsSync(path.join(source, "tools", "lsp.js")))
  throw new Error("Run npm run build:cli or npm run build before build:server.");
fs.rmSync(target, { recursive: true, force: true });
for (const relative of [
  "tools/lsp.js",
  "src/language/lsp.js",
  "src/cli/formatter.js",
]) {
  const destination = path.join(target, relative);
  fs.mkdirSync(path.dirname(destination), { recursive: true });
  fs.copyFileSync(path.join(source, relative), destination);
}
const coreTarget = path.join(target, "src", "compiler-core");
fs.mkdirSync(coreTarget, { recursive: true });
for (const file of fs.readdirSync(path.join(source, "src", "compiler-core"))) {
  if (file.endsWith(".js"))
    fs.copyFileSync(path.join(source, "src", "compiler-core", file), path.join(coreTarget, file));
}
fs.writeFileSync(path.join(target, "package.json"), `${JSON.stringify({ type: "module" }, null, 2)}\n`);
console.log(`Copied LineFX LSP server to ${target}`);
