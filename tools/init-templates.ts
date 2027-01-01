export const projectAgents = `# LineFX project guidance

- Create and edit creative source in \`.lfx\` files.
- Read \`linefx docs\` for exact syntax before guessing shape, transform, layout, or loop forms.
- Before exporting, run \`linefx check <file.lfx> --json\` and \`linefx lint <file.lfx>\`.
- Use \`linefx snapshot <file.lfx> --time 0s\` to inspect a frame, then adjust the time to inspect motion.
- Use \`linefx build <file.lfx>\` for a standalone HTML preview.
- Use \`canvas preset story\` and named \`layout\` regions for common poster/video sizes.
- For full edits, declare ordered \`scene\` blocks with local trimmed \`clip\` files, then use top-level \`audio\` tracks and adjacent-scene fade transitions.
- Timed text captions use absolute \`from\`/\`to\` times. Clips are silent and cover-cropped; audio tracks use linear volume.
- Run \`linefx lint <file.lfx>\` to find missing media files. Export a full timeline with \`linefx export <file.lfx> --format mp4\` or \`--format webm\`.
- \`linefx snapshot\` uses PNG for video timelines; the snapshot needs Chrome/Chromium/Edge and FFmpeg.
- For transparent PNG/WebM elements, omit \`background\` and export with \`--transparent\`.
- Treat lint geometry warnings as estimates; verify the composition in a rendered preview.
`;

export const linefxSkill = `---
name: linefx
description: Create and edit LineFX compositions in .lfx for posters, motion graphics, video elements, and complete video timelines.
---

# LineFX

Use LineFX source files (\`.lfx\`) to create graphics. Read \`linefx docs\` for the offline syntax reference and \`SPEC.md\` for the complete grammar.

## Workflow

1. Inspect the project's existing assets and conventions.
2. Edit the relevant \`.lfx\` file; avoid generated HTML unless explicitly requested.
3. Read \`linefx docs\` for exact syntax; names cannot contain hyphens, and shape styles do not accept transforms.
4. Run \`linefx check <file.lfx> --json\` and resolve errors using each diagnostic's suggestion.
5. Run \`linefx lint <file.lfx>\`; review contrast and text-geometry warnings.
6. Render a frame with \`linefx snapshot <file.lfx> --time 0s\` (or another time for animation), then refine.
7. For video timelines, ensure referenced media files exist, then export with \`linefx export <file.lfx> --format mp4\` or \`--format webm\`.

## Language rules

- Keep syntax small and consistent. Use \`canvas\`, \`background\`, shapes, named colors, and direct coordinates.
- Shape positions are center anchors and text is centered; there is no left/right text-alignment style in v1. Position text so the full centered line remains in bounds.
- Lines use \`from ... to ...\`; polygons use comma-separated x/y pairs; stroke width is positional after the stroke color (\`stroke ivory 3\`).
- Put transforms after shape declarations (\`rotate mark by 45\`). Easing is one of the names in \`linefx docs\`; loops use \`loop forever\` or \`loop <count> times\`, not a duration.
- A layout clause belongs between the shape name and \`at\`: \`text heading "Hello" in safe at center size 48\`.
- Use \`animate\` for motion, with explicit target, property, destination, duration, and optional easing.
- Use WOFF2, TTF, or OTF assets registered with \`font "Family" weight 700 from "fonts/file.woff2"\`.
- For transparent outputs, omit \`background\` and use PNG/WebM \`--transparent\`; explicit backgrounds remain opaque.
- \`snapshot --time\` accepts time literals such as \`1.5s\`; \`export --time\` accepts integer milliseconds such as \`1500\`. Use \`linefx --help\` or \`linefx docs\`, not subcommand \`--help\`.
- Provide \`--duration\` when exporting a program with \`loop forever\`.
- Keep loops bounded and use \`seed\` when reproducible randomness is needed.
- Local image assets must stay inside the project. Prefer relative paths.
- Video edits use \`duration\`, ordered \`scene name for 3s ... end\` blocks, and trimmed local clips. Keep audio in top-level \`audio\` statements; video clip audio is ignored.
- Captions use ordinary text with absolute \`from\`/\`to\` times. Scene transitions are adjacent-scene fades and overlap their scenes.
- Standalone HTML cannot package video/audio. Use CLI WebM/MP4 for full edits; video snapshots use PNG and require Chrome and FFmpeg.
- \`.motif\` is compatibility-only and emits a deprecation warning; write new programs as \`.lfx\`.
`;
