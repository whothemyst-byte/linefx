# Motif v1 decisions

## Language

- Programs are newline-separated and indentation-insensitive; blocks close
  with `end`. This keeps examples readable while making parsing predictable.
- Identifiers and strings use ASCII syntax, keywords are case-insensitive,
  identifiers are case-sensitive, and comments start with `//`.
- `let name be value` and `set name to value` are the variable forms.
  Expressions use standard mathematical precedence and English boolean words.
- Canvas units are CSS-independent pixels. Time literals are milliseconds or
  seconds (`ms`, `s`); angles are degrees. Circle `size` means diameter.
- A negative second coordinate may be written without a separator (`10 -20`);
  subtraction in an unparenthesized coordinate expression uses spaced `-`.
- Shapes have optional names and a default coral fill. Transforms target names.
  Polygon points are offsets from the polygon's anchor.
- Animation is timeline-based. `sequence` advances its children serially;
  `parallel` shares a start time. Easing is a small built-in set.
- `random` and `noise` are seeded and deterministic. A fixed per-run execution
  budget and recursion limit cap loops and function calls in the browser.
- No while-loop, external module loader, or runtime dependency is in v1.

## Tooling and interface

- TypeScript, Vite, and Vitest are the only project dependencies; TypeScript,
  Vite, Vitest, and Node type definitions are development dependencies. Vitest
  5 is used to keep the test toolchain on a patched release line.
- The CLI is compiled TypeScript and uses Node's built-in filesystem APIs. Its
  standalone HTML output embeds generated JavaScript and the canvas runtime.
- The playground is a single-page browser application, with a transparent
  textarea over a syntax-colored code layer rather than a heavyweight editor.
  Rendering stays on the main thread because all language execution is bounded.
- The interface uses an ink-dark workbench, warm paper editor, and vivid coral
  accent, with the canvas and source as the primary tools rather than a landing
  page.
- WebM export uses the browser's `canvas.captureStream` and `MediaRecorder`;
  PNG export uses `canvas.toBlob`. WebM recordings are five seconds and loop
  the animation timeline. No remote services, analytics, or remotely loaded
  fonts are used.
