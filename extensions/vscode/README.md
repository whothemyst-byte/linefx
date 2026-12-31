# LineFX for VS Code

Provides LineFX syntax highlighting, snippets, diagnostics, hover, completion,
document symbols, and formatting.

The extension uses the workspace's `dist-cli/tools/lsp.js` when present.
Otherwise it launches the server bundled under `server/dist-cli`.

Build the local server from the LineFX repository:

```sh
npm run build:cli
cd extensions/vscode
npm run build:server
```
