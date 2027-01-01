import type { Program } from "./ast.js";

export interface IRNode {
  id: number;
  kind: string;
  line: number;
  column: number;
  parentId?: number;
}

export interface IRProgram {
  format: "linefx-ir";
  version: 1;
  sourceName: string;
  sourceText: string;
  ast: Program;
  nodes: IRNode[];
}

export function lowerToIR(program: Program, sourceText: string, sourceName = "<input>"): IRProgram {
  const nodes: IRNode[] = [];
  const visit = (value: unknown, parentId?: number): void => {
    if (Array.isArray(value)) {
      value.forEach((item) => visit(item, parentId));
      return;
    }
    if (!value || typeof value !== "object") return;
    const node = value as Record<string, unknown>;
    let childParentId = parentId;
    if (typeof node.kind === "string" && typeof node.line === "number" &&
        typeof node.column === "number") {
      childParentId = nodes.length;
      nodes.push({
        id: childParentId,
        kind: node.kind,
        line: node.line,
        column: node.column,
        ...(parentId === undefined ? {} : { parentId }),
      });
    }
    for (const child of Object.values(node)) visit(child, childParentId);
  };
  visit(program);
  return { format: "linefx-ir", version: 1, sourceName, sourceText, ast: program, nodes };
}
