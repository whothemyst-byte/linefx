export const agentReference = `LineFX agent reference

Source
- Use UTF-8 .lfx files. One statement per line; comments start with //.
- Begin with canvas <width> <height>; optional background <color>.
- Shapes: circle, rect, line, polygon, path, text, image.
- Positions accept at center, at top left, or at <x> <y>.
- Colors accept CSS names and hex; add color, stroke, opacity to shapes.
- Transforms: move, rotate, scale. Animation: animate <shape> <property> to <value> over <duration>.
- Durations use ms or s. Expressions support variables, arithmetic, conditionals, bounded loops, functions, seeded random, and noise.
- Timeline blocks are sequence, parallel, and loop; group related shapes with group ... end.
- See linefx docs for the compact syntax overview and SPEC.md for the full v1 grammar.

Example
canvas 640 640
background "#101820"
circle mark at center size 120 color coral
text title "LINEFX" at center size 36 color ivory
animate mark rotation to 360 over 4s easing linear

Workflow
- linefx check artwork.lfx --json
- linefx lint artwork.lfx
- linefx snapshot artwork.lfx --time 2s [--output frame.svg]
- linefx build artwork.lfx [output.html]

Diagnostics
- check --json prints { ok, diagnostics }; each diagnostic has severity, code, line, column, message, and suggestion.
- lint uses conservative estimates for text geometry. Review warnings against the rendered composition.
- A static-output warning is informational when a still image is intentional.
- .motif remains readable but is deprecated; use .lfx for new files.
`;
