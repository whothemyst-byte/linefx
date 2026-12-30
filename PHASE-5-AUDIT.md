# Phase 5 audit

## Current state

- Unit tests cover lexer, parser, semantic checks, runtime, compiler core,
  modules, assets, formatting, LSP, export helpers, and playground helpers.
- The production build and benchmark checks pass.
- No golden-image regression suite exists.
- No fuzz harness exists.
- CI runs one Linux Ubuntu job only; no macOS, Windows, or cross-browser
  matrix exists.
- The playground has basic ARIA labels and live diagnostics, but no automated
  accessibility check.
- Generated JavaScript escapes `<`, `>`, and `&` in serialized source data.
  Standalone HTML titles are escaped. Module/import paths and image assets
  have explicit validation.
- Runtime safety has a 50,000 instruction budget, loop caps, recursion limit,
  10,000-value list/record budget, 1,000 path-segment cap, 8,192 canvas
  dimension cap, and 10 MiB per-image/25 MiB total asset limits.

## Findings

1. Golden-image coverage is missing. A visual change can pass unit tests while
   altering rendered pixels.
2. Fuzz coverage is missing. Lexer/parser recovery, continuation syntax,
   module paths, asset paths, and expression precedence need malformed-input
   stress tests.
3. Cross-browser coverage is missing. Browser-only APIs include Canvas2D,
   MediaRecorder, captureStream, CompressionStream, localStorage, clipboard,
   and keyboard/pointer input.
4. Accessibility is unverified. The playground needs automated checks for
   landmarks, labels, contrast, keyboard operation, focus order, and live
   diagnostic announcements.
5. Untrusted-file safety needs a dedicated adversarial suite. Check generated
   JavaScript/HTML injection, source-map escaping, asset data URLs, module
   path traversal, freeze/memory exhaustion, and malformed AST/IR behavior.
6. Browser export external tools remain optional system dependencies. Phase 5
   safety should verify clear errors and no unsafe shell interpolation.

## First Phase 5 slice

Start with a dedicated untrusted-file safety harness and fuzz corpus. This
slice will:

- generate malformed source inputs and assert no crash/hang,
- assert generated JavaScript/HTML contains no executable source-text close
  tags or injected script,
- assert module/asset paths cannot escape project roots,
- assert runtime budgets terminate adversarial loops/data,
- add a bounded fuzz runner to CI.

The first slice is implemented by `tests/untrusted-fuzz.test.ts` and
`npm run fuzz`. CI runs it in a separate Ubuntu fuzz job. The harness uses a
deterministic PRNG, 1,500 malformed/odd inputs, a mock canvas, and a 15-second
test budget. It checks unexpected compiler throws, runtime budget termination,
module/asset traversal rejection, source-text escaping, and list/record memory
bounds.

Golden-image, cross-browser, and accessibility suites follow after the
untrusted-file harness is stable.
