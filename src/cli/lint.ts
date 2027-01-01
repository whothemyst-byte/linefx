import type { CompiledLineFX } from "../compiler-api.js";
import type { Statement, TextStatement } from "../compiler-core/ast.js";
import { realpathSync, statSync } from "node:fs";
import path from "node:path";
import { diagnosticCodes, type Diagnostic } from "../compiler-core/errors.js";
import { cssNamedRgb } from "../runtime/canvas.js";
import { getLineFXInfo, renderSvg } from "./svg.js";

interface Color {
  r: number;
  g: number;
  b: number;
  a: number;
}

interface TextBox {
  line: number;
  text: string;
  left: number;
  top: number;
  right: number;
  bottom: number;
}

const attributes = (text: string): Record<string, string> =>
  Object.fromEntries([...text.matchAll(/([\w-]+)="([^"]*)"/g)].map((match) => [match[1]!, match[2]!]));

const decodeXml = (text: string): string => text
  .replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
  .replace(/&quot;/g, '"').replace(/&apos;/g, "'");

function color(value: string | undefined): Color | undefined {
  if (!value) return undefined;
  const hex = value.startsWith("#")
    ? value.slice(1)
    : cssNamedRgb[value.toLowerCase()];
  if (!hex || !/^(?:[\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})$/i.test(hex)) return undefined;
  const expanded = hex.length <= 4 ? [...hex].map((digit) => digit + digit).join("") : hex;
  return {
    r: parseInt(expanded.slice(0, 2), 16),
    g: parseInt(expanded.slice(2, 4), 16),
    b: parseInt(expanded.slice(4, 6), 16),
    a: expanded.length === 8 ? parseInt(expanded.slice(6, 8), 16) / 255 : 1,
  };
}

function luminance(value: Color): number {
  const linear = (channel: number): number => {
    const normalized = channel / 255;
    return normalized <= 0.04045 ? normalized / 12.92 : ((normalized + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * linear(value.r) + 0.7152 * linear(value.g) + 0.0722 * linear(value.b);
}

function contrastRatio(first: Color, second: Color): number {
  const values = [luminance(first), luminance(second)].sort((a, b) => b - a);
  return (values[0]! + 0.05) / (values[1]! + 0.05);
}

function textStatements(statements: Statement[]): TextStatement[] {
  const output: TextStatement[] = [];
  const visit = (body: Statement[]): void => {
    for (const statement of body) {
      if (statement.kind === "text") output.push(statement);
      else if ("body" in statement) visit(statement.body);
      else if (statement.kind === "if") {
        visit(statement.consequent);
        visit(statement.alternate);
      }
    }
  };
  visit(statements);
  return output;
}

function hasTimeDependence(value: unknown): boolean {
  if (!value || typeof value !== "object") return false;
  if (Array.isArray(value)) return value.some(hasTimeDependence);
  const record = value as Record<string, unknown>;
  if (record.kind === "animate" || record.kind === "time" || record.kind === "frame" ||
      record.kind === "clip" || record.kind === "transition" ||
      (record.kind === "text" && (record.from !== undefined || record.to !== undefined))) return true;
  return Object.values(record).some(hasTimeDependence);
}

function textBoxes(svg: string, width: number, height: number, source: TextStatement[]): TextBox[] {
  const sourceForText = new Map<string, TextStatement>();
  for (const statement of source) {
    if (!sourceForText.has(statement.text)) sourceForText.set(statement.text, statement);
  }
  const boxes: TextBox[] = [];
  for (const match of svg.matchAll(/<text\b([^>]*)>([\s\S]*?)<\/text>/g)) {
    const attrs = attributes(match[1]!);
    if (attrs.fill === "none" || Number(attrs.opacity ?? 1) <= 0) continue;
    const text = decodeXml(match[2]!);
    const statement = sourceForText.get(text);
    const size = Number(attrs["font-size"]);
    const matrix = attrs.transform?.match(/^matrix\(([^)]+)\)$/)?.[1]
      ?.trim().split(/\s+/).map(Number);
    if (!statement || !Number.isFinite(size) || size <= 0 || !matrix || matrix.length !== 6) continue;
    const [a, b, c, d, x, y] = matrix as [number, number, number, number, number, number];
    const localWidth = Math.max(...text.split(/\r?\n/).map((line) => line.length), 1) * size * 0.6;
    const corners = [
      [-localWidth / 2, -size / 2], [localWidth / 2, -size / 2],
      [-localWidth / 2, size / 2], [localWidth / 2, size / 2],
    ].map(([localX, localY]) => ({
      x: a * localX! + c * localY! + x,
      y: b * localX! + d * localY! + y,
    }));
    boxes.push({
      line: statement.line,
      text,
      left: Math.min(...corners.map((point) => point.x)),
      top: Math.min(...corners.map((point) => point.y)),
      right: Math.max(...corners.map((point) => point.x)),
      bottom: Math.max(...corners.map((point) => point.y)),
    });
  }
  return boxes;
}

function backgroundColor(svg: string, width: number, height: number): Color | undefined {
  for (const match of svg.matchAll(/<rect\b([^>]*)\/>/g)) {
    const attrs = attributes(match[1]!);
    if (Number(attrs.x) !== 0 || Number(attrs.y) !== 0 ||
        Number(attrs.width) !== width || Number(attrs.height) !== height ||
        Number(attrs.opacity ?? 1) < 1) continue;
    const candidate = color(attrs.fill);
    if (candidate?.a === 1) return candidate;
  }
  return undefined;
}

function diagnostic(
  code: Diagnostic["code"],
  line: number,
  message: string,
  suggestion: string,
  sourceName: string,
): Diagnostic {
  return { code, line, column: 1, message, suggestion, severity: "warning", sourceName };
}

function mediaStatements(statements: Statement[]): Array<Extract<Statement, { kind: "clip" | "audio" }>> {
  const media: Array<Extract<Statement, { kind: "clip" | "audio" }>> = [];
  for (const statement of statements) {
    if (statement.kind === "clip" || statement.kind === "audio") media.push(statement);
    if ("body" in statement) media.push(...mediaStatements(statement.body));
    if (statement.kind === "if") {
      media.push(...mediaStatements(statement.consequent), ...mediaStatements(statement.alternate));
    }
  }
  return media;
}

function mediaPathDiagnostic(
  media: Extract<Statement, { kind: "clip" | "audio" }>,
  projectRoot: string,
  sourceName: string,
): Diagnostic | undefined {
  const root = realpathSync(projectRoot);
  const resolved = path.resolve(root, ...media.source.split("/"));
  const relative = path.relative(root, resolved);
  if (relative.startsWith("..") || path.isAbsolute(relative)) {
    return diagnostic(diagnosticCodes.lintMissingMedia, media.line,
      `Media path "${media.source}" escapes the project root.`,
      "Use an existing local video or audio file beneath the project root.", sourceName);
  }
  try {
    const realPath = realpathSync(resolved);
    const realRelative = path.relative(root, realPath);
    if (realRelative.startsWith("..") || path.isAbsolute(realRelative) || !statSync(realPath).isFile()) {
      return diagnostic(diagnosticCodes.lintMissingMedia, media.line,
        `Media path "${media.source}" doesn't resolve to a file inside the project root.`,
        "Use an existing local video or audio file beneath the project root.", sourceName);
    }
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code;
    if (code !== "ENOENT" && code !== "ENOTDIR") throw error;
    return diagnostic(diagnosticCodes.lintMissingMedia, media.line,
      `Media file "${media.source}" doesn't exist.`,
      "Add the referenced file beneath the project root or correct its relative path.", sourceName);
  }
  return undefined;
}

export function lintLineFX(
  compiled: CompiledLineFX,
  sourceName: string,
  projectRoot = process.cwd(),
): Diagnostic[] {
  const info = getLineFXInfo(compiled.javascript);
  const svg = renderSvg(compiled.javascript, 0);
  const statements = textStatements(compiled.program.statements);
  const boxes = textBoxes(svg, info.width, info.height, statements);
  const diagnostics: Diagnostic[] = [];
  for (const media of mediaStatements(compiled.program.statements)) {
    const warning = mediaPathDiagnostic(media, projectRoot, sourceName);
    if (warning) diagnostics.push(warning);
  }

  const background = backgroundColor(svg, info.width, info.height);
  if (background) {
    for (const match of svg.matchAll(/<text\b([^>]*)>([\s\S]*?)<\/text>/g)) {
      const attrs = attributes(match[1]!);
      if (attrs.fill === "none" || Number(attrs.opacity ?? 1) < 1) continue;
      const foreground = color(attrs.fill);
      const size = Number(attrs["font-size"]);
      if (!foreground || foreground.a < 1 || !Number.isFinite(size)) continue;
      const ratio = contrastRatio(foreground, background);
      const required = size >= 24 ? 3 : 4.5;
      if (ratio < required) {
        const text = decodeXml(match[2]!);
        const statement = statements.find((candidate) => candidate.text === text);
        if (statement) diagnostics.push(diagnostic(
          diagnosticCodes.lintLowContrast,
          statement.line,
          `Text "${text}" has a contrast ratio of ${ratio.toFixed(2)}:1 against the canvas background.`,
          `Choose a text color with at least ${required}:1 contrast.`,
          sourceName,
        ));
      }
    }
  }

  for (const box of boxes) {
    if (box.left < 0 || box.top < 0 || box.right > info.width || box.bottom > info.height) {
      diagnostics.push(diagnostic(
        diagnosticCodes.lintTextOffCanvas,
        box.line,
        `Text "${box.text}" may extend beyond the canvas edge.`,
        "Move the text inward or reduce its size.",
        sourceName,
      ));
    }
  }

  for (let first = 0; first < boxes.length; first += 1) {
    for (let second = first + 1; second < boxes.length; second += 1) {
      const a = boxes[first]!;
      const b = boxes[second]!;
      const overlapWidth = Math.min(a.right, b.right) - Math.max(a.left, b.left);
      const overlapHeight = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
      if (overlapWidth <= 0 || overlapHeight <= 0) continue;
      const smallerArea = Math.min(
        (a.right - a.left) * (a.bottom - a.top),
        (b.right - b.left) * (b.bottom - b.top),
      );
      if (overlapWidth * overlapHeight < smallerArea * 0.1) continue;
      diagnostics.push(diagnostic(
        diagnosticCodes.lintTextOverlap,
        b.line,
        `Text "${b.text}" may overlap "${a.text}".`,
        "Move one text block or adjust its size so the text remains readable.",
        sourceName,
      ));
    }
  }

  if (!hasTimeDependence(compiled.program)) {
    diagnostics.push(diagnostic(
      diagnosticCodes.lintStaticOutput,
      statements[0]?.line ?? 1,
      "This composition has no animation or time-based expressions and will render as a static image.",
      "If motion was intended, add an animate statement or use time/frame in an expression; otherwise this warning is informational.",
      sourceName,
    ));
  }

  const unique = new Map<string, Diagnostic>();
  for (const item of diagnostics) unique.set(`${item.code}:${item.line}:${item.message}`, item);
  return [...unique.values()];
}
