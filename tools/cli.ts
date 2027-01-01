#!/usr/bin/env node
import { existsSync, readFileSync, watch } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { realpathSync } from "node:fs";
import { compileWithLoader, legacyExtensionWarning } from "../src/compiler-api.js";
import { diagnosticCodes, LineFXError, type Diagnostic } from "../src/compiler-core/errors.js";
import { standaloneHtml } from "../src/cli/standalone.js";
import { formatLineFX } from "../src/cli/formatter.js";
import { checkExportTools, exportLineFX, type ExportFormat } from "../src/cli/export.js";
import { renderSvg } from "../src/cli/svg.js";
import { lintLineFX } from "../src/cli/lint.js";
import { agentReference } from "./agent-reference.js";
import { linefxSkill, projectAgents } from "./init-templates.js";

const usage = `LineFX v1

Usage:
  linefx new <name.lfx>
  linefx check <file.lfx|file.motif> [--json]
  linefx lint <file.lfx|file.motif>
  linefx snapshot <file.lfx|file.motif> [--time <duration>] [--output <frame.svg|frame.png>]
  linefx docs
  linefx init [project-directory]
  linefx build <file.lfx|file.motif> [output.html]
  linefx export <file.lfx|file.motif> --format <png|svg|gif|webm|mp4|html> [--output <path>] [--time <milliseconds>] [--duration <time>] [--transparent]
  linefx export --check-tools --format <png|svg|gif|webm|mp4|html>
  linefx fmt <file.lfx|file.motif> [--check]
  linefx dev <file.lfx|file.motif> [--port <number>]

Legacy .motif files remain readable and produce a deprecation warning.

Commands:
  new    Create a starter LineFX program.
  check  Parse and validate a program; print stable JSON diagnostics with --json.
  lint   Warn about text contrast, layout, missing assets, and static output.
  snapshot Render a frame to SVG or PNG at the requested time.
  docs   Print the offline agent reference.
  init   Add LineFX guidance to a project without overwriting existing files.
  build  Write a standalone animated HTML file.
  export Write a PNG, SVG, GIF, WebM, MP4, or standalone HTML file.
  fmt    Format a LineFX source file.
  dev    Serve a live-reloading standalone preview.`;

function parseSnapshotTime(value: string): number | undefined {
  const match = value.match(/^(\d+(?:\.\d+)?)(ms|s)$/i);
  const number = match ? Number(match[1]) * (match[2]!.toLowerCase() === "s" ? 1000 : 1)
    : /^\d+$/.test(value) ? Number(value) : Number.NaN;
  return Number.isSafeInteger(number) && number >= 0 ? number : undefined;
}

function jsonDiagnostic(diagnostic: Diagnostic): Record<string, unknown> {
  return {
    severity: diagnostic.severity ?? "error",
    code: diagnostic.code,
    line: diagnostic.line,
    column: diagnostic.column,
    message: diagnostic.message,
    suggestion: diagnostic.suggestion,
    ...(diagnostic.sourceName ? { sourceName: diagnostic.sourceName } : {}),
  };
}

function cliInputDiagnostic(message: string, suggestion: string, sourceName?: string): Diagnostic {
  return {
    code: diagnosticCodes.cliInput,
    line: 1,
    column: 1,
    message,
    suggestion,
    ...(sourceName ? { sourceName } : {}),
  };
}

export async function runCli(args: string[]): Promise<number> {
  const [command, ...commandArgs] = args;
  if (command === "--help" || command === "-h" || !command) {
    console.log(usage);
    return command ? 0 : 1;
  }
  if (!["new", "check", "lint", "snapshot", "docs", "init", "build", "export", "fmt", "dev"].includes(command)) {
    console.error(`Unknown command "${command}".`);
    console.error(usage);
    return 1;
  }
  if (command === "docs") {
    if (commandArgs.length) {
      console.error("Usage: linefx docs");
      return 1;
    }
    console.log(agentReference.trimEnd());
    return 0;
  }
  if (command === "init") {
    if (commandArgs.length > 1 || commandArgs.some((argument) => argument.startsWith("--"))) {
      console.error("Usage: linefx init [project-directory]");
      return 1;
    }
    const root = path.resolve(commandArgs[0] ?? process.cwd());
    const agentsPath = path.join(root, "AGENTS.md");
    const skillPath = path.join(root, ".agents", "skills", "linefx", "SKILL.md");
    if (existsSync(agentsPath) || existsSync(skillPath)) {
      console.error(`LineFX guidance already exists in "${root}". Existing files were not changed.`);
      return 1;
    }
    try {
      await mkdir(path.dirname(skillPath), { recursive: true });
      await writeFile(agentsPath, projectAgents, { encoding: "utf8", flag: "wx" });
      await writeFile(skillPath, linefxSkill, { encoding: "utf8", flag: "wx" });
      console.log(`Created ${agentsPath}`);
      console.log(`Created ${skillPath}`);
      return 0;
    } catch (error) {
      console.error(`Cannot initialize LineFX guidance in "${root}": ${error instanceof Error ? error.message : String(error)}`);
      return 1;
    }
  }
  let inputPath: string | undefined;
  let outputPath: string | undefined;
  let exportFormat: ExportFormat | undefined;
  let exportTime = 0;
  let exportDuration: number | undefined;
  let snapshotTime = 0;
  let checkTools = false;
  let jsonOutput = false;
  let transparent = false;
  if (command === "export") {
    const positional: string[] = [];
    for (let index = 0; index < commandArgs.length; index += 1) {
      const argument = commandArgs[index];
      if (argument === "--format" || argument === "--output" || argument === "--time" ||
          argument === "--duration") {
        const value = commandArgs[index + 1];
        if (!value) {
          console.error(`Usage: linefx export <file.lfx> --format <png|svg|gif|webm|mp4|html> [--output <path>] [--time <milliseconds>] [--duration <time>] [--transparent]`);
          return 1;
        }
        if (argument === "--format") exportFormat = value as ExportFormat;
        else if (argument === "--output") outputPath = value;
        else if (argument === "--duration") {
          const duration = parseSnapshotTime(value);
          if (duration === undefined || duration <= 0) {
            console.error("--duration must be a positive time such as 5s or 250ms.");
            return 1;
          }
          exportDuration = duration;
        } else if (!/^\d+$/.test(value) || !Number.isSafeInteger(Number(value))) {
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
      } else if (argument.startsWith("--duration=")) {
        const duration = parseSnapshotTime(argument.slice(11));
        if (duration === undefined || duration <= 0) {
          console.error("--duration must be a positive time such as 5s or 250ms.");
          return 1;
        }
        exportDuration = duration;
      } else if (argument === "--check-tools") {
        checkTools = true;
      } else if (argument === "--transparent") {
        transparent = true;
      } else if (argument.startsWith("--")) {
        console.error(`Unknown export option "${argument}".`);
        return 1;
      } else {
        positional.push(argument);
      }
    }
    if (positional.length > 2 || (positional.length > 1 && outputPath)) {
      console.error(`Usage: linefx export <file.lfx> --format <png|svg|gif|webm|mp4|html> [--output <path>] [--time <milliseconds>] [--duration <time>] [--transparent]`);
      return 1;
    }
    inputPath = positional[0];
    if (positional.length > 1) outputPath = positional[1];
    if (checkTools && inputPath && outputPath) {
      console.error("--check-tools with input does not accept an output path.");
      return 1;
    }
    if (transparent && exportFormat !== "png" && exportFormat !== "webm") {
      console.error("--transparent is supported only with --format png or --format webm.");
      return 1;
    }
    if (exportDuration !== undefined && !["gif", "webm", "mp4"].includes(exportFormat ?? "")) {
      console.error("--duration is supported only with animated GIF, WebM, or MP4 exports.");
      return 1;
    }
  } else if (command === "check" || command === "lint" || command === "snapshot") {
    const positional: string[] = [];
    for (let index = 0; index < commandArgs.length; index += 1) {
      const argument = commandArgs[index]!;
      if (argument === "--json" && command === "check") {
        jsonOutput = true;
      } else if (argument === "--time" && command === "snapshot") {
        const value = commandArgs[index + 1];
        if (!value) {
          console.error("Usage: linefx snapshot <file.lfx> [--time <duration>] [--output <frame.svg|frame.png>]");
          return 1;
        }
        const time = parseSnapshotTime(value);
        if (time === undefined) {
          console.error("--time must be a non-negative number of milliseconds or seconds, such as 250ms or 2s.");
          return 1;
        }
        snapshotTime = time;
        index += 1;
      } else if (argument === "--output" && command === "snapshot") {
        const value = commandArgs[index + 1];
        if (!value) {
          console.error("Usage: linefx snapshot <file.lfx> [--time <duration>] [--output <frame.svg|frame.png>]");
          return 1;
        }
        outputPath = value;
        index += 1;
      } else if (argument.startsWith("--")) {
        console.error(`Unknown ${command} option "${argument}".`);
        return 1;
      } else {
        positional.push(argument);
      }
    }
    if (positional.length !== 1) {
      console.error(command === "snapshot"
        ? "Usage: linefx snapshot <file.lfx> [--time <duration>] [--output <frame.svg|frame.png>]"
        : command === "check" ? "Usage: linefx check <file.lfx|file.motif> [--json]"
          : "Usage: linefx lint <file.lfx|file.motif>");
      return 1;
    }
    inputPath = positional[0];
  } else {
    inputPath = commandArgs.find((argument, index) =>
      !argument.startsWith("--") && commandArgs[index - 1] !== "--port");
    outputPath = command === "build" ? commandArgs.find((argument, index) =>
      argument !== inputPath && index > 0 && !argument.startsWith("--")) : undefined;
  }
  const check = command === "fmt" && commandArgs.includes("--check");
  const warnedSources = new Set<string>();
  const collectedWarnings = new Map<string, Diagnostic>();
  const printWarnings = (warnings: Diagnostic[]): void => {
    for (const warning of warnings) {
      const key = `${warning.code}:${warning.sourceName ?? inputPath}`;
      if (warnedSources.has(key)) continue;
      warnedSources.add(key);
      collectedWarnings.set(key, warning);
      if (!jsonOutput) {
        console.warn(`${warning.sourceName ?? inputPath}:${warning.line}:${warning.column} [${warning.code}]: ${warning.message}`);
        console.warn(`  Fix: ${warning.suggestion}`);
      }
    }
  };
  if (command === "export" && checkTools) {
    if (!exportFormat || !["png", "svg", "gif", "webm", "mp4", "html"].includes(exportFormat)) {
      console.error("Usage: linefx export --check-tools --format <png|svg|gif|webm|mp4|html>");
      return 1;
    }
    const result = await checkExportTools(exportFormat);
    for (const line of result.lines) console.log(line);
    return result.ok ? 0 : 1;
  }
  if (!inputPath || (command === "export" && (!exportFormat || !["png", "svg", "gif", "webm", "mp4", "html"].includes(exportFormat))) ||
      (command === "fmt" && commandArgs.some((argument) =>
        argument !== inputPath && argument !== "--check")) ||
      (command === "dev" && commandArgs.some((argument, index) =>
        argument !== inputPath && argument !== "--port" && commandArgs[index - 1] !== "--port" &&
        !/^--port=\d+$/.test(argument)))) {
    console.error(command === "export"
      ? `Usage: linefx export <file.lfx> --format <png|svg|gif|webm|mp4|html> [--output <path>] [--time <milliseconds>] [--duration <time>] [--transparent]`
      : `Usage: linefx ${command} <file.lfx>${command === "build" ? " [output.html]"
        : command === "check" ? " [--json]" : command === "fmt" ? " [--check]"
          : command === "dev" ? " [--port <number>]" : ""}`);
    return 1;
  }

  if (command === "new") {
    const requested = /\.(?:lfx|motif)$/i.test(inputPath) ? inputPath : `${inputPath}.lfx`;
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
      const warning = legacyExtensionWarning(requested);
      if (warning) printWarnings([warning]);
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
    const message = `The input file must be beneath the project root "${projectRoot}".`;
    if (jsonOutput) console.log(JSON.stringify({ ok: false, diagnostics: [jsonDiagnostic(cliInputDiagnostic(message, "Move the source file under the project root or run the command from its project directory."))] }));
    else console.error(message);
    return 1;
  }
  let source: string;
  try {
    source = await readFile(input, "utf8");
  } catch (error) {
    const message = `Cannot read "${input}": ${error instanceof Error ? error.message : String(error)}`;
    if (jsonOutput) {
      console.log(JSON.stringify({
        ok: false,
        diagnostics: [jsonDiagnostic(cliInputDiagnostic(message, "Check the path and make sure the file exists and is readable.", relativeInput))],
      }));
    } else console.error(message);
    return 1;
  }
  const sourceName = relativeInput.replace(/\\/g, "/");
  printWarnings([legacyExtensionWarning(sourceName)].filter((warning): warning is Diagnostic => warning !== undefined));

  if (command === "fmt") {
    const formatted = formatLineFX(source);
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
    const loader = (name: string): string | undefined => {
      const warning = legacyExtensionWarning(name);
      if (warning) printWarnings([warning]);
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
            : extension === ".webp" ? "image/webp"
              : extension === ".woff2" ? "font/woff2"
                : extension === ".ttf" ? "font/ttf"
                  : extension === ".otf" ? "font/otf" : "application/octet-stream";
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
        printWarnings(compiled.warnings.filter((warning) => warning.sourceName !== sourceName));
        html = standaloneHtml(path.basename(input, path.extname(input)), compiled.javascript)
          .replace("</body>", `  <script>
    const source = new EventSource("/__linefx_reload");
    source.onmessage = () => location.reload();
  </script>
</body>`);
        console.log(`Rebuilt ${path.relative(process.cwd(), input) || path.basename(input)}`);
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        html = `<!doctype html><meta charset="utf-8"><title>LineFX build error</title><pre>${message.replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]!)}</pre>`;
        console.error(`LineFX dev rebuild failed: ${message}`);
      }
      for (const response of clients) response.write("data: reload\n\n");
    };
    rebuild();
    const server = createServer((request, response) => {
      if (request.url === "/__linefx_reload") {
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
      console.error(`Cannot start LineFX dev server: ${error.message}`);
      watcher?.close();
      process.exit(1);
    });
    watcher = watch(projectRoot, { recursive: true }, (_event, filename) => {
      if (!filename) return;
      const extension = path.extname(filename.toString()).toLowerCase();
      if (extension !== ".lfx" && extension !== ".motif" &&
          ![".png", ".jpg", ".jpeg", ".webp"].includes(extension)) return;
      if (rebuildTimer) clearTimeout(rebuildTimer);
      rebuildTimer = setTimeout(rebuild, 80);
    });
    server.listen(port, "127.0.0.1", () => {
      console.log(`LineFX dev preview: http://127.0.0.1:${port}/`);
      console.log("Watching .lfx and supported raster assets. Press Ctrl+C to stop.");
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
    const compiled = compileWithLoader(source, sourceName, (name) => {
      const warning = legacyExtensionWarning(name);
      if (warning) printWarnings([warning]);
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
            : extension === ".webp" ? "image/webp"
              : extension === ".woff2" ? "font/woff2"
                : extension === ".ttf" ? "font/ttf"
                  : extension === ".otf" ? "font/otf" : "application/octet-stream";
        return `data:${mime};base64,${bytes.toString("base64")}`;
      } catch {
        return undefined;
      }
    });
    printWarnings(compiled.warnings.filter((warning) => warning.sourceName !== sourceName));
    if (command === "lint") {
      const diagnostics = lintLineFX(compiled, sourceName, projectRoot);
      for (const diagnostic of diagnostics) {
        console.log(`${diagnostic.sourceName}:${diagnostic.line}:${diagnostic.column} [${diagnostic.code}] warning: ${diagnostic.message}`);
        console.log(`  Fix: ${diagnostic.suggestion}`);
      }
      if (!diagnostics.length) console.log(`OK ${path.relative(process.cwd(), input) || path.basename(input)}`);
      return 0;
    }
    if (command === "snapshot") {
      const hasVideoClips = Boolean(compiled.timeline?.scenes.some((scene) => scene.clips.length > 0));
      const output = outputPath
        ? path.resolve(outputPath)
        : path.join(path.dirname(input),
          `${path.basename(input, path.extname(input))}-snapshot.${hasVideoClips ? "png" : "svg"}`);
      const extension = path.extname(output).toLowerCase();
      if ((hasVideoClips && extension !== ".png") ||
          (!hasVideoClips && extension !== ".svg" && extension !== ".png")) {
        console.error(hasVideoClips
          ? "A video-timeline snapshot must use the .png extension."
          : "Snapshot output must use the .svg or .png extension.");
        return 1;
      }
      if (output === input) {
        console.error("The output file can't be the same as the source file.");
        return 1;
      }
      if (extension === ".png") {
        await exportLineFX(compiled.javascript, "png", output,
          path.basename(output, path.extname(output)), snapshotTime, false, undefined,
          compiled.timeline ? { timeline: compiled.timeline, projectRoot } : undefined);
      } else {
        await writeFile(output, renderSvg(compiled.javascript, snapshotTime), "utf8");
      }
      console.log(`Snapshot at ${snapshotTime}ms: ${output}`);
      return 0;
    }
    if (command === "check") {
      if (jsonOutput) {
        console.log(JSON.stringify({ ok: true, diagnostics: [...collectedWarnings.values()].map(jsonDiagnostic) }));
      } else {
        console.log(`OK ${path.relative(process.cwd(), input) || path.basename(input)}`);
      }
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
      await exportLineFX(compiled.javascript, exportFormat!, output,
        path.basename(output, path.extname(output)), exportTime, transparent, exportDuration,
        compiled.timeline ? { timeline: compiled.timeline, projectRoot } : undefined);
      console.log(`Exported ${output}`);
      return 0;
    }
    if (compiled.timeline?.scenes.some((scene) => scene.clips.length > 0) || compiled.timeline?.audio.length) {
      throw new Error("Standalone HTML builds can't package timeline video or audio. Use `linefx export --format webm|mp4`.");
    }
    await writeFile(output, standaloneHtml(path.basename(output, path.extname(output)), compiled.javascript), "utf8");
    console.log(`Built ${output}`);
    return 0;
  } catch (error) {
    if (error instanceof LineFXError) {
      const diagnostics = error.diagnostics ?? [error];
      if (command === "check" && jsonOutput) {
        console.log(JSON.stringify({
          ok: false,
          diagnostics: [
            ...diagnostics.map(jsonDiagnostic),
            ...[...collectedWarnings.values()].map(jsonDiagnostic),
          ],
        }));
      } else {
        for (const diagnostic of diagnostics) {
          console.error(`${input}:${diagnostic.line}:${diagnostic.column} [${diagnostic.code}]: ${diagnostic.message}`);
          console.error(`  Fix: ${diagnostic.suggestion}`);
        }
      }
    } else {
      const message = `LineFX ${command} failed: ${error instanceof Error ? error.message : String(error)}`;
      if (command === "check" && jsonOutput) {
        console.log(JSON.stringify({
          ok: false,
          diagnostics: [
            jsonDiagnostic(cliInputDiagnostic(message, "Review the source and retry.", sourceName)),
            ...[...collectedWarnings.values()].map(jsonDiagnostic),
          ],
        }));
      } else console.error(message);
    }
    return 1;
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === realpathSync(process.argv[1])) {
  process.exitCode = await runCli(process.argv.slice(2));
}
