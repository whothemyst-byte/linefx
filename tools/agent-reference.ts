export const agentReference = `LineFX agent reference

Source
- Use UTF-8 .lfx files. One statement per line; comments start with //.
- Identifiers use letters, digits, and underscores; hyphens are not allowed.
- Begin with canvas <width> <height>; optional background <color>.
- Presets: square 1080x1080, portrait 1080x1350, story 1080x1920, landscape 1920x1080.
- Declare layouts before shapes: layout safe at 64 96 width 952 height 1728; opt a shape in with \`in safe\` before \`at\`.
- Text weights are 100..900 by 100. Built-in fonts: sans, serif, mono.
- Custom font files are local WOFF2/TTF/OTF: font "Brand Sans" weight 700 from "fonts/brand.woff2".
- Shapes: circle, rect, line, polygon, path, text, image.
- Positions accept \`at center\`, \`at top left\`, \`at bottom center\`, or \`at <x> <y>\`. Positions anchor the shape's center; text is always centered there (no text-align option).
- Colors accept CSS names and hex; styles include \`color\`, \`opacity\`, and \`stroke <color> [width]\` (example: \`stroke ivory 3\`).
- Lines use \`line slash from <x> <y> to <x> <y>\`; polygons need three or more comma-separated point pairs: \`points 0 -20, 20 0, 0 20\`.
- Transforms are statements after shapes: \`move mark by 10 0\`, \`rotate mark by 45\`, \`scale mark by 1.2\`. Animation: \`animate mark rotation to 360 over 4s easing linear\`.
- Durations use ms or s. Expressions support variables, arithmetic, conditionals, bounded loops, functions, seeded random, and noise.
- Easing names: \`linear\`, \`ease in\`, \`ease out\`, \`ease in out\`, \`back\`, \`bounce\`.
- Timeline blocks are sequence, parallel, and \`loop forever\` or \`loop <count> times\`; loops do not take a duration.
- Video edits use duration <time>, ordered scene <name> for <time> ... end blocks, and local clips trimmed as clip <name> from "media/shot.mp4" trim <in> to <out>.
- Fade adjacent scenes with transition <from> to <to> fade over <time>. Audio tracks use audio <name> from "media/score.wav" at <time> volume <0..1> [trim <in> to <out>].
- Scene backgrounds follow their scene fades; transparent video compositing omits them so source footage remains visible.
- Text can use absolute visibility bounds: text caption "Words" at bottom center size 32 from 1s to 2s.
- Video clips keep audio by default; use the volume option to set gain or mute to silence it. Clips are cover-cropped, sequential within scenes, and padded by holding the last frame when needed. Audio tracks mix additively; captions use composition time.
- Video/audio paths must exist beneath the project root. Export full timelines as WebM/MP4; HTML and SVG cannot package source video/audio. Video-timeline snapshots use PNG and need Chrome plus FFmpeg.
- See linefx docs for the compact syntax overview and SPEC.md for the full v1 grammar.

Example
canvas 640 640
background "#101820"
circle mark at center size 120 color coral
text title "LINEFX" at center size 36 color ivory
animate mark rotation to 360 over 4s easing linear

Workflow
- Use \`linefx --help\` for CLI usage and \`linefx docs\` for this offline reference; subcommands do not accept \`--help\`.
- linefx check artwork.lfx --json
- linefx lint artwork.lfx
- linefx snapshot artwork.lfx --time 2s [--output frame.svg]
- linefx build artwork.lfx [output.html]
- linefx export overlay.lfx --format webm --duration 5s --transparent
- linefx export edit.lfx --format mp4
- \`snapshot --time\` accepts \`2s\` or \`250ms\`; \`export --time\` takes integer milliseconds, e.g. \`1500\`.

Diagnostics
- check --json prints { ok, diagnostics }; each diagnostic has severity, code, line, column, message, and suggestion.
- lint uses conservative estimates for text geometry. Review warnings against the rendered composition.
- A static-output warning is informational when a still image is intentional.
- Transparent export supports PNG and WebM only; source backgrounds stay opaque, and MP4 has no alpha.
- \`loop forever\` exports need a finite \`--duration\`.
- .motif remains readable but is deprecated; use .lfx for new files.
`;
