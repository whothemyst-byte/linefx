export function lowerToIR(program, sourceText, sourceName = "<input>") {
    const nodes = [];
    const visit = (value, parentId) => {
        if (Array.isArray(value)) {
            value.forEach((item) => visit(item, parentId));
            return;
        }
        if (!value || typeof value !== "object")
            return;
        const node = value;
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
        for (const child of Object.values(node))
            visit(child, childParentId);
    };
    visit(program);
    return { format: "linefx-ir", version: 1, sourceName, sourceText, ast: program, nodes };
}
