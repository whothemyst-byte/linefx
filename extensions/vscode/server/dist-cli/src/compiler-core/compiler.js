import { check } from "./semantic.js";
import { parseTokensRecovering } from "./parser.js";
import { lexRecovering } from "./lexer.js";
import { lowerToIR } from "./ir.js";
import { generateProgram } from "./codegen.js";
export function compileProgram(program, sourceText, sourceName = "<input>") {
    const diagnostics = check(program).sort((left, right) => left.line - right.line || left.column - right.column);
    if (diagnostics.length > 0)
        return { ok: false, diagnostics };
    const ir = lowerToIR(program, sourceText, sourceName);
    return {
        ok: true,
        program,
        ir,
        generated: generateProgram(ir),
        diagnostics: [],
    };
}
export function compileSource(source, sourceName = "<input>") {
    const lexed = lexRecovering(source);
    const parsed = parseTokensRecovering(lexed.tokens);
    const diagnostics = [...lexed.diagnostics, ...parsed.diagnostics, ...check(parsed.program)]
        .sort((left, right) => left.line - right.line || left.column - right.column);
    if (diagnostics.length > 0)
        return { ok: false, diagnostics };
    return compileProgram(parsed.program, source, sourceName);
}
