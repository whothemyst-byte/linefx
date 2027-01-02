# LineFX

LineFX is a readable, deterministic programming language for motion graphics and
generative design. Write `.lfx` source, render it to a canvas, animate it,
and export standalone HTML, PNG, SVG, GIF, WebM, or MP4.

[![license](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

## Install after the approved release

The `linefx` package is prepared but has not been published. Do not expect
these install commands to work until publication is explicitly approved.

```sh
npm install -g linefx
linefx --help
```

Or use it without a global install:

```sh
npx linefx --help
```

The npm package name is `linefx`; the CLI command is `linefx`.
Existing `.motif` sources and imports remain readable and display a
deprecation warning; use `.lfx` for new files.

## Your first animation

Create `hello.lfx`:

```linefx
canvas 640 640
background "#101820"
circle mark at center size 120 color coral
animate mark x to 500 over 2s easing ease in out
```

Check and build it:

```sh
linefx check hello.lfx
linefx build hello.lfx
```

Open `hello.html`. It contains its own renderer and works without a network
connection.

## Run the playground from a fresh clone

Requirements: Node.js 20.19+ or 22.12+, npm.

```sh
git clone https://github.com/whothemyst-byte/linefx.git linefx
cd linefx
npm install
npm run dev
```

Open the local URL printed by Vite. The playground includes:

- live editor with syntax highlighting
- live canvas preview
- play/pause controls
- compiler diagnostics
- 33 numbered gallery examples, including posters and transparent overlays
- PNG and WebM export
- shareable URL links
- local autosave
- local raster asset loading
- local WOFF2, TTF, and OTF font loading

## CLI

```sh
linefx new hello.lfx
linefx check hello.lfx
linefx check hello.lfx --json
linefx lint hello.lfx
linefx snapshot hello.lfx --time 2s
linefx docs
linefx init
linefx build hello.lfx
linefx fmt hello.lfx
linefx fmt --check hello.lfx
linefx dev hello.lfx
linefx export hello.lfx --format svg --time 1250
linefx export lower-third.lfx --format webm --duration 5s --transparent
linefx check examples/video-editing.lfx
linefx export examples/video-editing.lfx --format mp4
linefx export --check-tools --format mp4
```

`export` supports `png`, `svg`, `gif`, `webm`, `mp4`, and `html`.
PNG/GIF/WebM/MP4 CLI export uses optional system Chrome/Chromium/Edge and
ffmpeg executables. Chrome is searched on macOS, Linux, and Windows; set
`LINEFX_CHROME` to select a specific browser executable. Export subprocesses
have bounded timeouts and report capture/render progress. Run
`linefx export --check-tools` to probe the installed tools.
Pass `--transparent` with PNG or WebM to preserve a clear canvas; explicit
LineFX backgrounds remain opaque. MP4 cannot preserve alpha. Animated exports
use the program's duration; a program containing `loop forever` needs an
explicit `--duration`, for example `--duration 5s`.

Video projects use ordered `scene` blocks, trimmed local `clip` sources,
optional adjacent-scene fades, absolute caption ranges, and top-level `audio`
tracks. Clip audio is kept by default; use `volume 0.5` to lower it or `mute`
to silence it. Clips are centered cover-cropped and concatenated within each
scene; a scene pads its final frame if it outlasts its clip sequence. Top-level
audio tracks use linear gain and are mixed additively with clip audio. WAV,
MP3, M4A, AAC, OGG, FLAC, and MP4 files can be audio sources. Full animated
video-timeline exports include clip audio when present and use `ffprobe`
(normally included with FFmpeg) to detect audio streams. Video/audio paths
resolve beneath the project root, including symlink checks. `build`/standalone HTML
and SVG cannot package source video or audio. `linefx snapshot` automatically
uses PNG for a video timeline and composites the requested source frame; this
needs Chrome/Chromium/Edge and FFmpeg. Use WebM/MP4 for full video exports.
The [`examples/video-editing.lfx`](examples/video-editing.lfx) sample requires
local `media/shot.mp4` and `media/score.wav` files.

`check --json` returns stable diagnostics with source locations and suggested
fixes. `lint` checks solid-background text contrast, estimated text overlap and
canvas bounds, missing assets, and compositions without motion. Text geometry
and the static-output finding are heuristics; static artwork is valid. `snapshot`
writes an SVG frame without requiring a browser; `--time` accepts values such as
`250ms` or `2s`. `docs` prints a compact offline reference for agents. `init`
creates project-local `AGENTS.md` and `.agents/skills/linefx/SKILL.md` files and
refuses to overwrite either existing file.

## Language at a glance

```linefx
canvas 640 640
let palette be [coral, ivory, gold]
let card be { title: "LINEFX", tint: coral }

for index from 0 to 7
  circle dot at 80 + index * 70 320 size 24 color palette at index % 3
end

circle badge at center size 120 color card.tint
animate badge rotation to 360 over 2s easing ease in out
```

LineFX includes:

- canvas size presets, named layout regions, background, named and hex colors
- circle, rect, line, polygon, text, path, and image
- fill, stroke, opacity, transforms, groups
- variables, math, comparisons, if/else, repeat, for, functions
- lists and records
- reusable components
- modules and relative imports
- time/frame values
- mouse/keyboard input snapshots
- gradients
- numeric font weights and local custom fonts
- seeded random and noise
- pure math/color standard library

See [`SPEC.md`](SPEC.md) for grammar and examples.

## Documentation

- [`SPEC.md`](SPEC.md) — language grammar and examples
- [`VISION.md`](VISION.md) — proposed unified creative-language direction
- [`README.md`](README.md) — install and tutorial
- [`ERROR-CODES.md`](ERROR-CODES.md) — stable diagnostic codes
- [`DECISIONS.md`](DECISIONS.md) — technical decisions
- [`CONTRIBUTING.md`](CONTRIBUTING.md) — contributor workflow
- [`SECURITY.md`](SECURITY.md) — vulnerability reporting
- [`CHANGELOG.md`](CHANGELOG.md) — release history

The [LineFX documentation website](https://whothemyst-byte.github.io/linefx/)
and [`website/`](website/) source are published through GitHub Pages.

```sh
npm run build:website
```

## Tests and quality

```sh
npm test
npm run benchmark
npm run fuzz
npm run build
npm run golden
npm run cross-browser
npm run accessibility
npm run licenses
```

The project includes unit, parser/runtime, fuzz, golden-image, cross-browser,
accessibility, CLI, LSP, and package verification.

## Contributing

Contributions are welcome. Read [`CONTRIBUTING.md`](CONTRIBUTING.md), follow
the Code of Conduct, and add focused tests for behavior changes.

## License

MIT. See [`LICENSE`](LICENSE).
