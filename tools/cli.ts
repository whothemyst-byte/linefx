#!/usr/bin/env node
import { readFileSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { compileWithLoader } from "../src/compiler-api.js";
import { MotifError } from "../src/compiler-core/errors.js";
import { standaloneHtml } from "../src/cli/standalone.js";

const usage = `Motif v1

Usage:
  motif new <name.motif>
  motif check <file.motif>
  motif build <file.motif> [output.html]

Commands:
  new    Create a starter Motif program.
  check  Parse and validate a program.
  build  Write a standalone animated HTML file.`;

export async function runCli(args: string[]): Promise<number> {
  const [command, inputPath, outputPath] = args;
  if (command === "--help" || command === "-h" || !command) {
    console.log(usage);
    return command ? 0 : 1;
  }
  if (command !== "new" && command !== "check" && command !== "build") {
    console.error(`Unknown command "${command}".`);
    console.error(usage);
    return 1;
  }
  if (!inputPath || (command === "check" && outputPath)) {
    console.error(`Usage: motif ${command} <file.motif>${command === "build" ? " [output.html]" : ""}`);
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
    const output = outputPath
      ? path.resolve(outputPath)
      : path.join(path.dirname(input), `${path.basename(input, path.extname(input))}.html`);
    if (output === input) {
      console.error("The output file can't be the same as the source file.");
      return 1;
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

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  process.exitCode = await runCli(process.argv.slice(2));
}
