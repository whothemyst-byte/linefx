# Motif

Motif is a readable, deterministic programming language for motion graphics and
generative design. Write `.motif` source, render it to a canvas, animate it,
and export standalone HTML, PNG, SVG, GIF, WebM, or MP4.

[![npm](https://img.shields.io/npm/v/motif-language.svg)](https://www.npmjs.com/package/motif-language)
[![license](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

## Install the public package

```sh
npm install -g motif-language
motif --help
```

Or use it without a global install:

```sh
npx motif-language --help
```

The npm package name is `motif-language`; the CLI command is `motif`.

## Your first animation

Create `hello.motif`:

```motif
canvas 640 640
background "#101820"
circle mark at center size 120 color coral
animate mark x to 500 over 2s easing ease in out
```

Check and build it:

```sh
motif check hello.motif
motif build hello.motif
```

Open `hello.html`. It contains its own renderer and works without a network
connection.

## Run the playground from a fresh clone

Requirements: Node.js 20.19+ or 22.12+, npm.

```sh
git clone https://github.com/whothemyst-byte/motif.git
cd motif
npm install
npm run dev
```

Open the local URL printed by Vite. The playground includes:

- live editor with syntax highlighting
- live canvas preview
- play/pause controls
- compiler diagnostics
- 30 example programs
- PNG and WebM export
- shareable URL links
- local autosave
- local raster asset loading

## CLI

```sh
motif new hello.motif
motif check hello.motif
motif build hello.motif
motif fmt hello.motif
motif fmt --check hello.motif
motif dev hello.motif
motif export hello.motif --format svg --time 1250
motif export --check-tools --format mp4
```

`export` supports `png`, `svg`, `gif`, `webm`, `mp4`, and `html`.
PNG/GIF/WebM/MP4 CLI export uses optional system Chrome/Chromium/Edge and
ffmpeg executables. Run `motif export --check-tools` to probe them.

## Language at a glance

```motif
canvas 640 640
let palette be [coral, ivory, gold]
let card be { title: "MOTIF", tint: coral }

for index from 0 to 7
  circle dot at 80 + index * 70 320 size 24 color palette at index % 3
end

circle badge at center size 120 color card.tint
animate badge rotation to 360 over 2s easing ease in out
```

Motif includes:

- canvas, background, named and hex colors
- circle, rect, line, polygon, text, path, and image
- fill, stroke, opacity, transforms, groups
- variables, math, comparisons, if/else, repeat, for, functions
- lists and records
- reusable components
- modules and relative imports
- time/frame values
- mouse/keyboard input snapshots
- gradients
- seeded random and noise
- pure math/color standard library

See [`SPEC.md`](SPEC.md) for grammar and examples.

## Documentation

- [`SPEC.md`](SPEC.md) — language grammar and examples
- [`README.md`](README.md) — install and tutorial
- [`ERROR-CODES.md`](ERROR-CODES.md) — stable diagnostic codes
- [`BENCHMARKS.md`](BENCHMARKS.md) — performance budgets
- [`DECISIONS.md`](DECISIONS.md) — technical decisions
- [`CONTRIBUTING.md`](CONTRIBUTING.md) — contributor workflow
- [`SECURITY.md`](SECURITY.md) — vulnerability reporting
- [`CHANGELOG.md`](CHANGELOG.md) — release history

The static documentation website source is in [`website/`](website/).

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
