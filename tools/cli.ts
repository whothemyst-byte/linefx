#!/usr/bin/env node
import { readFileSync, watch } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { realpathSync } from "node:fs";
import { compileWithLoader } from "../src/compiler-api.js";
import { MotifError } from "../src/compiler-core/errors.js";
import { standaloneHtml } from "../src/cli/standalone.js";
import { formatMotif } from "../src/cli/formatter.js";
import { checkExportTools, exportMotif, type ExportFormat } from "../src/cli/export.js";

const usage = `Motif v1

Usage:
  motif new <name.motif>
  motif check <file.motif>
  motif build <file.motif> [output.html]
  motif export <file.motif> --format <png|svg|gif|webm|mp4|html> [--output <path>] [--time <milliseconds>]
  motif export --check-tools --format <png|svg|gif|webm|mp4|html>
  motif fmt <file.motif> [--check]
  motif dev <file.motif> [--port <number>]

Commands:
  new    Create a starter Motif program.
  check  Parse and validate a program.
  build  Write a standalone animated HTML file.
  export Write a PNG, SVG, GIF, WebM, MP4, or standalone HTML file.
  fmt    Format a Motif source file.
  dev    Serve a live-reloading standalone preview.`;

export async function runCli(args: string[]): Promise<number> {
  const [command, ...commandArgs] = args;
  if (command === "--help" || command === "-h" || !command) {
    console.log(usage);
    return command ? 0 : 1;
  }
  if (!["new", "check", "build", "export", "fmt", "dev"].includes(command)) {
    console.error(`Unknown command "${command}".`);
    console.error(usage);
    return 1;
  }
  let inputPath: string | undefined;
  let outputPath: string | undefined;
  let exportFormat: ExportFormat | undefined;
  let exportTime = 0;
  let checkTools = false;
  if (command === "export") {
    const positional: string[] = [];
    for (let index = 0; index < commandArgs.length; index += 1) {
      const argument = commandArgs[index];
      if (argument === "--format" || argument === "--output" || argument === "--time") {
        const value = commandArgs[index + 1];
        if (!value) {
          console.error(`Usage: motif export <file.motif> --format <png|svg|gif|webm|mp4|html> [--output <path>] [--time <milliseconds>]`);
          return 1;
        }
        if (argument === "--format") exportFormat = value as ExportFormat;
        else if (argument === "--output") outputPath = value;
        else if (!/^\d+$/.test(value) || !Number.isSafeInteger(Number(value))) {
          console.error("--time must be a non-negative integer number of milliseconds.");
          return 1;
        } else exportTime = Number(value);
        index += 1;
      } else if (argument.startsWith("--format=")) {
        exportFormat = argument.slice(9) as ExportFormat;
      } else if (argument.startsWith("--output=")) {
        outputPath = argument.slice(9);
      } else if (argument.startsWith("--time=")) {
        const value = argument.slice(7);
        if (!/^\d+$/.test(value) || !Number.isSafeInteger(Number(value))) {
          console.error("--time must be a non-negative integer number of milliseconds.");
          return 1;
        }
        exportTime = Number(value);
      } else if (argument === "--check-tools") {
        checkTools = true;
      } else if (argument.startsWith("--")) {
        console.error(`Unknown export option "${argument}".`);
        return 1;
      } else {
        positional.push(argument);
      }
    }
    if (positional.length > 2 || (positional.length > 1 && outputPath)) {
      console.error(`Usage: motif export <file.motif> --format <png|svg|gif|webm|mp4|html> [--output <path>] [--time <milliseconds>]`);
      return 1;
    }
    inputPath = positional[0];
    if (positional.length > 1) outputPath = positional[1];
    if (checkTools && inputPath && outputPath) {
      console.error("--check-tools with input does not accept an output path.");
      return 1;
    }
  } else {
    inputPath = commandArgs.find((argument, index) =>
      !argument.startsWith("--") && commandArgs[index - 1] !== "--port");
    outputPath = command === "build" ? commandArgs.find((argument, index) =>
      argument !== inputPath && index > 0 && !argument.startsWith("--")) : undefined;
  }
  const check = command === "fmt" && commandArgs.includes("--check");
  if (command === "export" && checkTools) {
    if (!exportFormat || !["png", "svg", "gif", "webm", "mp4", "html"].includes(exportFormat)) {
      console.error("Usage: motif export --check-tools --format <png|svg|gif|webm|mp4|html>");
      return 1;
    }
    const result = await checkExportTools(exportFormat);
    for (const line of result.lines) console.log(line);
    return result.ok ? 0 : 1;
  }
  if (!inputPath || (command === "export" && (!exportFormat || !["png", "svg", "gif", "webm", "mp4", "html"].includes(exportFormat))) ||
      (command === "check" && commandArgs.length > 1) ||
      (command === "fmt" && commandArgs.some((argument) =>
        argument !== inputPath && argument !== "--check")) ||
      (command === "dev" && commandArgs.some((argument, index) =>
        argument !== inputPath && argument !== "--port" && commandArgs[index - 1] !== "--port" &&
        !/^--port=\d+$/.test(argument)))) {
    console.error(command === "export"
      ? `Usage: motif export <file.motif> --format <png|svg|gif|webm|mp4|html> [--output <path>] [--time <milliseconds>]`
      : `Usage: motif ${command} <file.motif>${command === "build" ? " [output.html]" : command === "fmt" ? " [--check]" : command === "dev" ? " [--port <number>]" : ""}`);
    return 1;
  }

  if (command === "new") {
    const requested = inputPath.toLowerCase().endsWith(".motif") ? inputPath : `${inputPath}.motif`;
    const target = path.resolve(requested);
    const projectRoot = path.resolve(process.cwd());
    const relativeTarget = path.relative(projectRoot, target);
    if (relativeTarget.startsWith("..") || path.isAbsolute(relativeTarget)) {
      console.error(`The new file must be beneath the project root "${projectRoot}".`);
      return 1;
    }
    const starter = `canvas 640 640
background "#101820"
circle mark at center size 120 color coral
animate mark x to 500 over 2s easing ease in out
`;
    try {
      await mkdir(path.dirname(target), { recursive: true });
      await writeFile(target, starter, { encoding: "utf8", flag: "wx" });
      console.log(`Created ${path.relative(process.cwd(), target) || path.basename(target)}`);
      return 0;
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      console.error(`Cannot create "${target}": ${message}`);
      return 1;
    }
  }

  const input = path.resolve(inputPath);
  const projectRoot = path.resolve(process.cwd());
  const relativeInput = path.relative(projectRoot, input);
  if (relativeInput.startsWith("..") || path.isAbsolute(relativeInput)) {
    console.error(`The input file must be beneath the project root "${projectRoot}".`);
    return 1;
  }
  let source: string;
  try {
    source = await readFile(input, "utf8");
  } catch (error) {
    console.error(`Cannot read "${input}": ${error instanceof Error ? error.message : String(error)}`);
    return 1;
  }

  if (command === "fmt") {
    const formatted = formatMotif(source);
    if (check) {
      if (formatted !== source) {
        console.error(`${path.relative(process.cwd(), input) || path.basename(input)} isn't formatted.`);
        return 1;
      }
      console.log(`OK ${path.relative(process.cwd(), input) || path.basename(input)}`);
      return 0;
    }
    await writeFile(input, formatted, "utf8");
    console.log(`Formatted ${path.relative(process.cwd(), input) || path.basename(input)}`);
    return 0;
  }

  if (command === "dev") {
    const portArgument = commandArgs.find((argument) => argument.startsWith("--port="));
    const portIndex = commandArgs.indexOf("--port");
    const port = Number(portArgument?.slice(7) ?? (portIndex >= 0 ? commandArgs[portIndex + 1] : 3000));
    if (!Number.isInteger(port) || port < 1 || port > 65535) {
      console.error("The port must be an integer from 1 to 65535.");
      return 1;
    }
    const sourceName = relativeInput.replace(/\\/g, "/");
    const loader = (name: string): string | undefined => {
      const resolved = path.resolve(projectRoot, ...name.split("/"));
      const relative = path.relative(projectRoot, resolved);
      if (relative.startsWith("..") || path.isAbsolute(relative)) return undefined;
      try { return readFileSync(resolved, "utf8"); } catch { return undefined; }
    };
    const assetLoader = (name: string): string | undefined => {
      const resolved = path.resolve(projectRoot, ...name.split("/"));
      const relative = path.relative(projectRoot, resolved);
      if (relative.startsWith("..") || path.isAbsolute(relative)) return undefined;
      try {
        const bytes = readFileSync(resolved);
        const extension = path.extname(resolved).toLowerCase();
        const mime = extension === ".png" ? "image/png"
          : extension === ".jpg" || extension === ".jpeg" ? "image/jpeg"
            : extension === ".webp" ? "image/webp" : "application/octet-stream";
        return `data:${mime};base64,${bytes.toString("base64")}`;
      } catch { return undefined; }
    };
    let html = "";
    let rebuildTimer: NodeJS.Timeout | undefined;
    const clients = new Set<import("node:http").ServerResponse>();
    const rebuild = (): void => {
      try {
        const current = readFileSync(input, "utf8");
        const compiled = compileWithLoader(current, sourceName, loader, assetLoader);
        html = standaloneHtml(path.basename(input, path.extname(input)), compiled.javascript)
          .replace("</body>", `  <script>
    const source = new EventSource("/__motif_reload");
    source.onmessage = () => location.reload();
  </script>
</body>`);
        console.log(`Rebuilt ${path.relative(process.cwd(), input) || path.basename(input)}`);
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        html = `<!doctype html><meta charset="utf-8"><title>Motif build error</title><pre>${message.replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]!)}</pre>`;
        console.error(`Motif dev rebuild failed: ${message}`);
      }
      for (const response of clients) response.write("data: reload\n\n");
    };
    rebuild();
    const server = createServer((request, response) => {
      if (request.url === "/__motif_reload") {
        response.writeHead(200, { "Content-Type": "text/event-stream", "Cache-Control": "no-cache", Connection: "keep-alive" });
        response.write(": connected\n\n");
        clients.add(response);
        request.on("close", () => clients.delete(response));
        return;
      }
      response.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
      response.end(html);
    });
    let watcher: ReturnType<typeof watch> | undefined;
    server.on("error", (error) => {
      console.error(`Cannot start Motif dev server: ${error.message}`);
      watcher?.close();
      process.exit(1);
    });
    watcher = watch(projectRoot, { recursive: true }, (_event, filename) => {
      if (!filename) return;
      const extension = path.extname(filename.toString()).toLowerCase();
      if (extension !== ".motif" && ![".png", ".jpg", ".jpeg", ".webp"].includes(extension)) return;
      if (rebuildTimer) clearTimeout(rebuildTimer);
      rebuildTimer = setTimeout(rebuild, 80);
    });
    server.listen(port, "127.0.0.1", () => {
      console.log(`Motif dev preview: http://127.0.0.1:${port}/`);
      console.log("Watching .motif and supported raster assets. Press Ctrl+C to stop.");
    });
    const stop = (): void => {
      watcher?.close();
      for (const response of clients) response.end();
      server.close(() => process.exit(0));
    };
    process.on("SIGINT", stop);
    process.on("SIGTERM", stop);
    return await new Promise<number>(() => undefined);
  }

  try {
    const sourceName = relativeInput.replace(/\\/g, "/");
    const compiled = compileWithLoader(source, sourceName, (name) => {
      const resolved = path.resolve(projectRoot, ...name.split("/"));
      const relative = path.relative(projectRoot, resolved);
      if (relative.startsWith("..") || path.isAbsolute(relative)) return undefined;
      try {
        return readFileSync(resolved, "utf8");
      } catch {
        return undefined;
      }
    }, (name) => {
      const resolved = path.resolve(projectRoot, ...name.split("/"));
      const relative = path.relative(projectRoot, resolved);
      if (relative.startsWith("..") || path.isAbsolute(relative)) return undefined;
      try {
        const bytes = readFileSync(resolved);
        const extension = path.extname(resolved).toLowerCase();
        const mime = extension === ".png" ? "image/png"
          : extension === ".jpg" || extension === ".jpeg" ? "image/jpeg"
            : extension === ".webp" ? "image/webp" : "application/octet-stream";
        return `data:${mime};base64,${bytes.toString("base64")}`;
      } catch {
        return undefined;
      }
    });
    if (command === "check") {
      console.log(`OK ${path.relative(process.cwd(), input) || path.basename(input)}`);
      return 0;
    }
    const output = command === "export"
      ? outputPath
        ? path.resolve(outputPath)
        : path.join(path.dirname(input), `${path.basename(input, path.extname(input))}.${exportFormat}`)
      : outputPath
      ? path.resolve(outputPath)
      : path.join(path.dirname(input), `${path.basename(input, path.extname(input))}.html`);
    if (output === input) {
      console.error("The output file can't be the same as the source file.");
      return 1;
    }
    if (command === "export") {
      await exportMotif(compiled.javascript, exportFormat!, output, path.basename(output, path.extname(output)), exportTime);
      console.log(`Exported ${output}`);
      return 0;
    }
    await writeFile(output, standaloneHtml(path.basename(output, path.extname(output)), compiled.javascript), "utf8");
    console.log(`Built ${output}`);
    return 0;
  } catch (error) {
    if (error instanceof MotifError) {
      const diagnostics = error.diagnostics ?? [error];
      for (const diagnostic of diagnostics) {
        console.error(`${input}:${diagnostic.line}:${diagnostic.column} [${diagnostic.code}]: ${diagnostic.message}`);
        console.error(`  Fix: ${diagnostic.suggestion}`);
      }
    } else {
      console.error(`Motif ${command} failed: ${error instanceof Error ? error.message : String(error)}`);
    }
    return 1;
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === realpathSync(process.argv[1])) {
  process.exitCode = await runCli(process.argv.slice(2));
}
