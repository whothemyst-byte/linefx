import { diagnosticCodes, LineFXError } from "./errors.js";
import { parse } from "./parser.js";
const normalize = (value) => value.replace(/\\/g, "/").replace(/^\.\//, "").replace(/\/+/g, "/");
const resolveSpecifier = (from, specifier) => {
    if (/^[A-Za-z][A-Za-z0-9+.-]*:/.test(specifier) || specifier.startsWith("//")) {
        throw new LineFXError("Remote module URLs aren't supported.", 1, 1, "Use a relative .lfx or .motif path inside the project.", diagnosticCodes.remoteImport);
    }
    if (!specifier.startsWith("./") && !specifier.startsWith("../")) {
        throw new LineFXError(`"${specifier}" isn't a relative module path.`, 1, 1, 'Use a path such as "./brand.lfx".', diagnosticCodes.importEscape);
    }
    if (!/\.(?:lfx|motif)$/i.test(specifier)) {
        throw new LineFXError(`"${specifier}" isn't a LineFX module.`, 1, 1, "Use a relative path ending in .lfx or .motif.", diagnosticCodes.importEscape);
    }
    const fromParts = normalize(from).split("/");
    fromParts.pop();
    const parts = specifier.split("/");
    for (const part of parts) {
        if (part === "." || part === "")
            continue;
        if (part === "..") {
            if (fromParts.length === 0) {
                throw new LineFXError("This import escapes the project root.", 1, 1, "Keep module paths beneath the project root.", diagnosticCodes.importEscape);
            }
            fromParts.pop();
        }
        else {
            fromParts.push(part);
        }
    }
    return fromParts.join("/");
};
const gatherNames = (statements) => {
    const names = new Set();
    const visit = (statement) => {
        if (statement.kind === "let" || statement.kind === "for" ||
            statement.kind === "function" || statement.kind === "component" ||
            statement.kind === "group" || statement.kind === "place" || statement.kind === "gradient" ||
            ["circle", "rect", "line", "polygon", "text", "image"].includes(statement.kind)) {
            if ("name" in statement && typeof statement.name === "string")
                names.add(statement.name);
        }
        if (statement.kind === "function" || statement.kind === "component") {
            statement.parameters.forEach((name) => names.add(name));
        }
        if ("body" in statement && Array.isArray(statement.body))
            statement.body.forEach(visit);
        if (statement.kind === "if") {
            statement.consequent.forEach(visit);
            statement.alternate.forEach(visit);
        }
    };
    statements.forEach(visit);
    return names;
};
const namespaceProgram = (program, prefix, imports, localNames) => {
    const mapName = (name) => imports.get(name) ?? (localNames.has(name) ? `${prefix}${name}` : name);
    const transformExpression = (expression) => {
        if (expression.kind === "identifier")
            return { ...expression, name: mapName(expression.name) };
        if (expression.kind === "call")
            return { ...expression, name: mapName(expression.name),
                arguments: expression.arguments.map(transformExpression) };
        if (expression.kind === "unary")
            return { ...expression, operand: transformExpression(expression.operand) };
        if (expression.kind === "binary")
            return { ...expression,
                left: transformExpression(expression.left), right: transformExpression(expression.right) };
        if (expression.kind === "list")
            return { ...expression, elements: expression.elements.map(transformExpression) };
        if (expression.kind === "index")
            return { ...expression,
                target: transformExpression(expression.target), index: transformExpression(expression.index) };
        if (expression.kind === "record")
            return { ...expression,
                fields: expression.fields.map((field) => ({ ...field, value: transformExpression(field.value) })) };
        if (expression.kind === "field")
            return { ...expression, target: transformExpression(expression.target) };
        return expression;
    };
    let transformStatement;
    const transformValue = (value, allowStatement = true) => {
        if (Array.isArray(value))
            return value.map((item) => transformValue(item, allowStatement));
        if (!value || typeof value !== "object")
            return value;
        const record = value;
        if (typeof record.kind === "string" && [
            "literal", "identifier", "unary", "binary", "call", "list", "index", "record", "field",
        ].includes(record.kind)) {
            return transformExpression(value);
        }
        if (allowStatement && typeof record.kind === "string" && [
            "canvas", "gradient", "background", "seed", "let", "set", "setIndex", "setField", "add",
            "circle", "rect", "line", "polygon", "text", "image", "move", "rotate", "scale", "animate",
            "sequence", "parallel", "loop", "group", "if", "repeat", "for", "function", "call",
            "return", "component", "place", "import", "export",
        ].includes(record.kind)) {
            return transformStatement(value);
        }
        const output = {};
        for (const [key, item] of Object.entries(record))
            output[key] = transformValue(item, allowStatement);
        return output;
    };
    transformStatement = (statement) => {
        const clone = transformValue(statement, false);
        if ("name" in clone && typeof clone.name === "string") {
            clone.name = mapName(clone.name);
        }
        if (clone.kind === "function" || clone.kind === "component") {
            clone.parameters = clone.parameters.map((name) => `${prefix}${name}`);
        }
        if (clone.kind === "place")
            clone.component = mapName(clone.component);
        if ("body" in clone && Array.isArray(clone.body)) {
            clone.body = clone.body.map(transformStatement);
        }
        if (clone.kind === "if") {
            clone.consequent = clone.consequent.map(transformStatement);
            clone.alternate = clone.alternate.map(transformStatement);
        }
        return clone;
    };
    return { statements: program.statements.filter((s) => s.kind !== "import" && s.kind !== "export")
            .map(transformStatement) };
};
export function linkProject(source, sourceName, loadSource) {
    const entryPath = normalize(sourceName);
    const modules = new Map();
    const stack = [];
    const deprecatedSources = new Set();
    const visit = (path, text) => {
        const existing = modules.get(path);
        if (existing)
            return existing;
        if (/\.motif$/i.test(path))
            deprecatedSources.add(path);
        if (stack.includes(path)) {
            const cycle = [...stack.slice(stack.indexOf(path)), path].join(" -> ");
            throw new LineFXError(`This module import cycle is unsupported: ${cycle}.`, 1, 1, "Remove the cycle so module loading is acyclic.", diagnosticCodes.importCycle);
        }
        stack.push(path);
        const program = parse(text);
        const exports = new Map();
        const exportNames = new Set();
        const imports = [];
        for (const statement of program.statements) {
            if (statement.kind === "export") {
                for (const name of statement.names) {
                    if (exportNames.has(name)) {
                        throw new LineFXError(`The export "${name}" is declared more than once.`, statement.line, statement.column, "Export each name only once.", diagnosticCodes.duplicateExport);
                    }
                    exportNames.add(name);
                }
            }
            if (statement.kind === "import")
                imports.push(statement);
        }
        const importMap = new Map();
        const dependencyInfo = new Map();
        for (const imported of imports) {
            const resolved = resolveSpecifier(path, imported.source);
            const dependencyText = loadSource(resolved);
            if (dependencyText === undefined) {
                throw new LineFXError(`I can't load module "${resolved}".`, 1, 1, "Add this file beneath the project root.", diagnosticCodes.missingImport);
            }
            const dependency = visit(resolved, dependencyText);
            dependencyInfo.set(resolved, dependency);
            for (const name of imported.names) {
                const target = dependency.exports.get(name);
                if (!target) {
                    throw new LineFXError(`The module "${resolved}" doesn't export "${name}".`, 1, 1, `Add export { ${name} } to "${resolved}".`, diagnosticCodes.missingExport);
                }
                importMap.set(name, target);
            }
        }
        const prefix = `__linefx_m${modules.size}_`;
        const localNames = gatherNames(program.statements);
        const namespaced = namespaceProgram(program, prefix, importMap, localNames);
        for (const name of exportNames) {
            const target = importMap.get(name) ?? (localNames.has(name) ? `${prefix}${name}` : undefined);
            if (!target) {
                throw new LineFXError(`The export "${name}" isn't declared in this module.`, 1, 1, "Declare the name or import it before exporting it.", diagnosticCodes.missingExport);
            }
            exports.set(name, target);
        }
        const info = { path, program, exports, importMap, statements: namespaced.statements };
        modules.set(path, info);
        stack.pop();
        return info;
    };
    const entry = visit(entryPath, source);
    const merged = [];
    const addDependencies = (info) => {
        for (const imported of info.program.statements.filter((s) => s.kind === "import")) {
            const resolved = resolveSpecifier(info.path, imported.source);
            const dependency = modules.get(resolved);
            if (dependency)
                addDependencies(dependency);
        }
        if (info.path !== entryPath)
            merged.push(...info.statements);
    };
    addDependencies(entry);
    const entryCanvas = entry.statements.find((statement) => statement.kind === "canvas");
    if (entryCanvas)
        merged.unshift(entryCanvas);
    merged.push(...entry.statements.filter((statement) => statement !== entryCanvas));
    return { program: { statements: merged }, sourceText: source, deprecatedSources: [...deprecatedSources] };
}
;
