export const projectAgents = `# LineFX project guidance

- Create and edit creative source in \`.lfx\` files.
- Before exporting, run \`linefx check <file.lfx> --json\` and \`linefx lint <file.lfx>\`.
- Use \`linefx snapshot <file.lfx> --time 0s\` to inspect a frame, then adjust the time to inspect motion.
- Use \`linefx build <file.lfx>\` for a standalone HTML preview.
- Use \`canvas preset story\` and named \`layout\` regions for common poster/video sizes.
- For transparent PNG/WebM elements, omit \`background\` and export with \`--transparent\`.
- Treat lint geometry warnings as estimates; verify the composition in a rendered preview.
`;

export const linefxSkill = `---
name: linefx
description: Create and edit LineFX compositions in .lfx for posters, motion graphics, and video elements.
---

# LineFX

Use LineFX source files (\`.lfx\`) to create graphics. Read \`linefx docs\` for the offline syntax reference and \`SPEC.md\` for the complete grammar.

## Workflow

1. Inspect the project's existing assets and conventions.
2. Edit the relevant \`.lfx\` file; avoid generated HTML unless explicitly requested.
3. Run \`linefx check <file.lfx> --json\` and resolve errors using each diagnostic's suggestion.
4. Run \`linefx lint <file.lfx>\`; review contrast and text-geometry warnings.
5. Render a frame with \`linefx snapshot <file.lfx> --time 0s\` (or another time for animation), then refine.

## Language rules

- Keep syntax small and consistent. Use \`canvas\`, \`background\`, shapes, named colors, and direct coordinates.
- Use \`animate\` for motion, with explicit target, property, destination, duration, and optional easing.
- Use WOFF2, TTF, or OTF assets registered with \`font "Family" weight 700 from "fonts/file.woff2"\`.
- For transparent outputs, omit \`background\` and use PNG/WebM \`--transparent\`; explicit backgrounds remain opaque.
- Provide \`--duration\` when exporting a program with \`loop forever\`.
- Keep loops bounded and use \`seed\` when reproducible randomness is needed.
- Local image assets must stay inside the project. Prefer relative paths.
- \`.motif\` is compatibility-only and emits a deprecation warning; write new programs as \`.lfx\`.
`;
