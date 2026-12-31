import { check } from "./semantic.js";
import { parseTokensRecovering } from "./parser.js";
import { lexRecovering } from "./lexer.js";
import { lowerToIR } from "./ir.js";
import { generateProgram } from "./codegen.js";
import { legacyDiagnosticCode } from "./errors.js";
const preserveLegacyDiagnosticIds = (diagnostics) => diagnostics.map((diagnostic) => {
    const legacyCode = legacyDiagnosticCode(diagnostic.code);
    return legacyCode ? { ...diagnostic, legacyCode } : diagnostic;
});
export function compileProgram(program, sourceText, sourceName = "<input>") {
    const diagnostics = preserveLegacyDiagnosticIds(check(program)).sort((left, right) => left.line - right.line || left.column - right.column);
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
    const diagnostics = preserveLegacyDiagnosticIds([
        ...lexed.diagnostics, ...parsed.diagnostics, ...check(parsed.program),
    ])
        .sort((left, right) => left.line - right.line || left.column - right.column);
    if (diagnostics.length > 0)
        return { ok: false, diagnostics };
    return compileProgram(parsed.program, source, sourceName);
}
