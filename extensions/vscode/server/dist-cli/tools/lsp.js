#!/usr/bin/env node
import { realpathSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { startLspServer } from "../src/language/lsp.js";
if (process.argv[1] && fileURLToPath(import.meta.url) === realpathSync(process.argv[1])) {
    startLspServer();
}
