# Motif

Motif is a small, readable programming language for motion graphics and
generative design. Write a `.motif` file, see it on a canvas, then export a
standalone HTML page, PNG, or WebM. The playground runs entirely in your
browser; it has no backend, account, or remote runtime dependencies.

## From a fresh clone

You need Node.js 20.19+ (or 22.12+) and npm.

Build the documentation website:

```sh
npm run build:website
```

The website is written to `dist-website/`. It contains install, tutorial,
language reference, standard library, error code, cookbook, and playground
navigation. The playground link targets `/playground/`; deploy the existing
root playground build at that path.

From a fresh clone, install dependencies and start the playground:

```sh
npm install
npm run dev
```

Open the local URL printed by Vite. Choose an example in the left rail, edit
the program, and the canvas updates as you type. Press **Ctrl/⌘ + Enter** to
compile immediately. Use **Pause** to stop the preview, **PNG** to save a
still, or **Record WebM** to save a five-second looping clip.

The example gallery contains all 20 numbered example programs. The playground
automatically saves the current source to browser localStorage and restores it
on the next visit. **Share** copies a URL whose hash contains the complete
UTF-8 source gzip-compressed and encoded as URL-safe base64 with a version
prefix; opening that URL loads the shared source without a backend. Older
uncompressed share payloads remain readable. Hash links take priority over
autosave. External browser URL limits remain a platform constraint, so the
playground rejects links over 8,000 characters and asks for a shorter program.
localStorage can be unavailable or full in private/restricted contexts; save
and restore failures notify once and the playground continues in-memory.

Run the tests and make a production build:

```sh
npm test
npm run build
npm run golden
npm run cross-browser
npm run accessibility
```

Start a new Motif program from the CLI:

```sh
npm run motif -- new hello.motif
```

`new` creates a starter program without overwriting an existing file.

The compiler core is checked separately without browser DOM or Node ambient
types. Diagnostic identifiers are documented in [`ERROR-CODES.md`](ERROR-CODES.md).
CI also runs the compiler and mock-canvas frame budgets in [`BENCHMARKS.md`](BENCHMARKS.md):

```sh
npm run benchmark
```

The Chromium golden-image suite renders two fixed 320×320 Motif programs at
1250 ms and compares their actual canvas pixels with checked-in baselines:

```sh
npx playwright install chromium
npm run golden
```

Update baselines only after reviewing an intentional visual change:

```sh
npx playwright test tests/golden.spec.ts --update-snapshots
```

The cross-browser suite runs the playground in Chromium, Firefox, and WebKit:

```sh
npx playwright install --with-deps chromium firefox webkit
npm run cross-browser
```

It checks the 20-example gallery, editor/canvas/diagnostic UI, pointer input,
localStorage autosave restore, and hash-share loading.

The Chromium accessibility suite checks the initial playground against WCAG
2A/2AA, keyboard tab order and focus visibility, example button names/current
state, live diagnostic announcements, and the canvas label:

```sh
npx playwright install chromium
npm run accessibility
```

The playground is written to `dist/`. The compiled Node CLI is written to
`dist-cli/`. To check a program or create a standalone HTML file:

```sh
npm run motif -- check examples/01-coral-orbit.motif
npm run motif -- build examples/01-coral-orbit.motif
```

Build accepts an optional output path:

```sh
npm run motif -- build examples/01-coral-orbit.motif orbit.html
```

To use the `motif` command directly, build once and link the local package:

```sh
npm run build
npm link
motif check examples/01-coral-orbit.motif
motif build examples/01-coral-orbit.motif
```

Format a source file deterministically, or check formatting in CI:

```sh
motif fmt hello.motif
motif fmt --check hello.motif
```

The formatter preserves comments, normalizes two-space block indentation,
puts block endings on their own line, and reflows expressions longer than 88
characters at binary operators. Reflowed expressions use trailing backslash
continuations and indented continuation lines. `--check` exits non-zero when
the file would change.

Start a local live-reloading standalone preview:

```sh
motif dev hello.motif
motif dev hello.motif --port 3001
```

The dev server listens on `127.0.0.1:3000` by default, rebuilds on `.motif`
and supported raster asset changes, and reloads the browser through SSE.
It serves a standalone HTML preview with no runtime dependencies.

The Node LSP server provides diagnostics, hover, completion, workspace
symbols, semantic tokens, document symbols, and formatting. Completion
includes open-document declarations and workspace symbols. Workspace folders
from `initialize` are indexed for `.motif` files with workspace-root safety.
It uses Node built-ins and the existing compiler core; no runtime package
dependency is required:

```sh
npm run build:cli
node dist-cli/tools/lsp.js
```

The VS Code extension under `extensions/vscode` launches the workspace
`dist-cli/tools/lsp.js` when available, then falls back to its bundled
`server/dist-cli` copy. It contributes Motif syntax highlighting, snippets,
and LSP-backed editor features, including semantic highlighting and
multi-workspace-folder initialization. Run `npm run build:server` inside the
extension directory after building the repository to refresh the bundled
server.

## A 10-minute Motif tutorial

Create `hello.motif`:

```motif
canvas 640 640
background midnightblue
circle sun at center size 180 color coral
circle moon at 440 320 size 52 color ivory
animate moon x to 200 over 2s easing ease in out
```

Check and build it:

```sh
npm run motif -- check hello.motif
npm run motif -- build hello.motif
```

Open `hello.html`. The page contains its own renderer and keeps animating
without Motif or a network connection.

### 1. Draw and style

`canvas` is pixels wide by pixels high. Shapes draw in order, and `center`,
`left`, `right`, `top`, and `bottom` are anchors. Coordinates are `x y` pairs.
Circle size is its diameter.

```motif
canvas 800 600
background "#15212b"
circle sun at center size 160 fill gold
rect frame at center width 280 height 220 color ivory stroke coral 3
line ray from 120 100 to 300 260 stroke coral 4
polygon jewel at 400 300 points 0 -80, 60 0, 0 80, -60 0 color coral
text label "A small bright idea" at center size 28 color ivory
```

The default fill is coral. `fill` and `color` are equivalent. Stroke is
optional; opacity ranges from 0 to 1. Hex colors accept three or six digits.
Named colors use standard CSS color names.

### Draw paths and curves

A path block uses local coordinates relative to its anchor. `move` starts a
subpath, `line` draws a line, `quadratic cx cy x y` draws a quadratic curve,
`cubic c1x c1y c2x c2y x y` draws a cubic curve, and `close` closes the
current subpath. `curve` is a cubic alias, so the exact example is:

```motif
canvas 640 640
path ribbon at center fill coral stroke ivory 3
  move 0 0
  curve 20 -40 80 40 120 0
  line 100 60
  close
end
```

Paths use the canvas nonzero fill rule and reuse shape fill, stroke, opacity,
and transforms. A program is capped at 1,000 path segments.

### 2. Add variables and expressions

Declare values with `let name be value`, then update them with `set name to
value`. Arithmetic follows the usual precedence. Comparisons and boolean
operators are `==`, `!=`, `<`, `<=`, `>`, `>=`, `and`, `or`, and `not`.

```motif
canvas 640 640
let petals be 8
let size be 24 * petals
if petals > 6 and size >= 100
  background coral
else
  background midnightblue
end
circle center at center size size color ivory
```

Use `//` for comments. A trailing backslash outside strings and comments
continues the next physical line; the continuation newline is removed. This
can split a long expression:

```motif
let total be alpha + beta + gamma + delta + epsilon + \
  zeta + eta
```

Time literals such as `2s` or `250ms` convert to
milliseconds. Angles are degrees; coordinates and sizes are pixels.

### 3. Use ordered lists

List literals use brackets. `at` reads a zero-based index; `set name at index
to value` replaces an element; `add value to name` appends one. Lists can
contain numbers, strings, booleans, named colors, and nested lists.

```motif
canvas 640 640
let palette be [coral, ivory, gold]
set palette at 1 to midnightblue
add coral to palette
for index from 0 to 3
  circle dot at 120 + index * 120 320 size 50 color palette at index % 4
end
```

Indexes must be whole numbers in range. Invalid reads and writes report a
runtime diagnostic. A list has a safe 10,000-value budget, including nested
elements, so untrusted or generated data cannot exhaust the browser.

### 4. Use named-field records

Record literals use braces and colon-separated fields. Read a field with
`record.field`; update an existing field with `set record.field to value`.
Fields retain declaration order and missing fields are runtime errors.

```motif
canvas 640 640
let card be { title: "MOTIF", tint: coral, sizes: [80, 120] }
let title be card.title
set card.tint to gold
set card.sizes to [99, 120]
circle badge at center size card.sizes at 0 color card.tint
text label "MOTIF" at 320 430 size 28 color ivory
```

Records may contain numbers, strings, booleans, named colors, lists, and
nested records. Lists may contain records. Record field names are identifiers;
computed keys, methods, prototypes, and inheritance are deliberately absent.
The 10,000-value data budget applies to each record and nested value.

### 5. Repeat a pattern

`repeat` runs its block a fixed number of times. `for` includes the end value
when the step reaches it. Every loop counts against a per-frame instruction
budget, so a runaway program returns a diagnostic instead of locking the tab.

```motif
canvas 640 640
background "#f3eee4"
let x be 100
repeat 6 times
  circle dot at x 320 size 28 color coral
  set x to x + 80
end
```

```motif
canvas 640 640
for row from 0 to 3
  for column from 0 to 3
    circle cell at 100 + column * 120 100 + row * 120 size 24 color ivory
  end
end
```

### 6. Reuse a function

Functions take named parameters and can return an expression:

```motif
canvas 640 640
function doubled(value)
  return value * 2
end
let diameter be doubled(60)
circle button at center size diameter color coral
```

Use `call functionName(arguments)` for a function whose result you don't need.

### Standard library: math and color

Pure numeric helpers include `abs`, `min`, `max`, `clamp`, `floor`, `ceil`,
`round`, `sqrt`, `sin`, `cos`, and `lerp`. Trigonometric inputs are degrees.
`sqrt` is non-negative, `clamp` requires its minimum to be no greater than
its maximum, and `lerp` `t` ranges from 0 to 1.

```motif
let ring be clamp(140 + sin(45) * 40, 120, 200)
let midpoint be lerp(10, 20, 0.25)
```

Pure color helpers include `rgb`, `hsl`, `mix`, `lighten`, and `darken`.
RGB channels are 0–255; HSL hue is 0–360 and saturation/lightness are
0–100. `mix` `t` and lighten/darken amounts are 0–1. Color inputs accept
standard CSS names, hex values, or color-helper results. `mix` interpolates
encoded sRGB channels. Outputs are canonical lower-case CSS hex colors.

```motif
let tint be mix(coral, gold, 0.5)
let bright be lighten(tint, 0.12)
let dark be darken(rebeccapurple, 0.15)
circle badge at center size 120 color bright
```

### 7. Reuse a component

Components declare reusable groups with named parameters. A placement creates
an independently targetable identity:

```motif
canvas 640 640
component badge(label, tint)
  circle back at center size label color tint
end
place badge(120, coral) as hero at 320 320
place badge(80, gold) as second at 120 120
move hero by 10 20
rotate second by 15
```

Component-local coordinates are relative to the placement origin, and `center`
is the placement origin. Parameters are ordinary Motif values. Each placement
gets a unique identity; `hero` and `second` can be transformed separately.
Component body shape names are local and prefixed per placement.

### Reuse gradients

Named linear and radial gradients can be used by `fill` or `stroke`. The
exact linear form is:

```motif
canvas 640 640
gradient sunset linear from 0 0 to 1 1 stop 0 coral stop 1 gold end
circle sun at center size 240 fill sunset
```

Radial gradients use `gradient name radial at cx cy radius r`. Coordinates
and radius are normalized local values from 0 to 1. They map to the current
shape bounds, so the same gradient can be reused on different-sized shapes.
Stops are normalized into ascending offset order; offsets must be finite
from 0 to 1, and invalid stop colors produce diagnostics.

### 8. Animate and transform

Animation targets a named shape and one numeric property: `x`, `y`, `size`,
`width`, `height`, `opacity`, `rotation`, or `scale`. Easing options are
`linear`, `ease in`, `ease out`, `ease in out`, `back`, and `bounce`.

```motif
canvas 640 640
circle moon at center size 48 color ivory
sequence
  animate moon x to 500 over 1s easing ease in out
  animate moon y to 420 over 500ms easing bounce
end
```

`parallel` starts its animation statements together. `loop 3 times` repeats
an animation block; `loop forever` repeats it continuously. Use `move name by
x y`, `rotate name by degrees`, and `scale name by factor` to transform a
shape or group. A group applies transforms to all of its contents:

```motif
canvas 640 640
group mark
  circle core at center size 80 color coral
  circle ring at center size 160 stroke ivory 2
end
rotate mark by 20
scale mark by 1.2
```

### 9. Use deterministic time and frames

`frame rate` is a top-level statement after `canvas`. It sets the configured
frame rate; without it, Motif uses 60 fps. `24 frames` converts to
`24 * 1000 / configured frame rate` milliseconds.

```motif
canvas 640 640
frame rate 60
circle moon at 320 320 size 40 color ivory
animate moon x to 200 + time / 100 + frame over 24 frames
```

`time` is elapsed milliseconds and `frame` is the integer frame index at the
requested render time. Both are read-only animation-expression values.
Rendering at the same requested time and frame rate produces the same result
regardless of display refresh rate.

### 10. Share names with explicit modules

A module exports only the names listed by `export { ... }`. A relative import
brings those names into the importing program:

```motif
canvas 640 640
import { palette, drawMark } from "./brand.motif"
call drawMark(palette at 0)
```

`brand.motif` explicitly exports both names:

```motif
let palette be [coral, ivory, gold]
function drawMark(tint)
  circle mark at center size 120 color tint
end
export { palette, drawMark }
```

Imports are local `.motif` files only. The CLI resolves relative paths beneath
the project root; browser callers pass an explicit virtual-file map. Remote
URLs, root escapes, duplicate exports, missing exports, and cycles report
diagnostics. Standalone HTML embeds the resolved dependency graph.

### 11. Read mouse and keyboard input

`mouse x` and `mouse y` read pointer coordinates in canvas pixels. `key
"Space" is down` checks a browser key code. The playground listens only while
the preview is active and maps pointer coordinates through the canvas CSS
rectangle to canvas pixels.

```motif
canvas 640 640
circle cursor at mouse x mouse y size 24 color coral
if key "Space" is down
  background midnightblue
end
```

Core rendering accepts an explicit input snapshot:

```ts
compiled.render(canvas, time, {
  mouse: { x: 320, y: 240 },
  keys: new Set(["Space"]),
});
```

Node and standalone rendering use a documented neutral snapshot (mouse
0/0 and no keys down) unless a caller supplies one. Standalone callers can
pass the snapshot as the third `renderMotif(canvas, time, input)` argument.
Programs cannot register listeners or access arbitrary window/device state.

### 12. Keep generative work reproducible

Set a seed before using `random` or `noise`. The same seed and source produce
the same values each run.

```motif
canvas 640 640
seed 42
background "#101820"
for index from 0 to 11
  circle grain at random(40, 600) random(40, 600) size random(8, 24) color coral opacity noise(index)
end
```

`random()` returns a number from 0 up to (but not including) 1.
`random(max)` chooses from 0 to `max`; `random(min, max)` chooses from `min`
to `max`. `noise(x)` and `noise(x, y)` return stable values from 0 to 1.

Variables are dynamically typed (`number`, `string`, or `boolean`) and scoped
to their block. A nested block can read or update an outer variable with
`set`, but a `let` declared inside a block does not escape it. Functions are
hoisted, but use only their parameters and local variables; they do not
capture globals or caller variables. Numeric operations require numbers,
except `+`, which concatenates when either operand is a string. Division and
modulo by zero report runtime errors with a line, column, and suggested fix.

## Errors and limits

Syntax and semantic errors show their line, column, plain-language explanation,
and a suggested fix in the playground and CLI. One Motif statement goes on each
line; blocks end with `end`. See [`SPEC.md`](SPEC.md) for the full grammar and
the example programs in [`examples/`](examples/).

Loop counts and recursive calls have safety limits. Canvas dimensions must be
between 1 and 8192 pixels. WebM export uses the browser's `MediaRecorder` and
records a five-second looping clip; PNG export uses the canvas image encoder.
If a browser doesn't support WebM recording, the playground reports it and
keeps PNG export available.

Local raster images use `image name "assets/poster.webp" at center width 480
height 640`. The playground file input supplies project-relative files through
an asset map. CLI builds resolve relative assets beneath the project root and
standalone HTML embeds validated raster data URLs. PNG, JPEG, and WebP are
accepted; each file is limited to 10 MiB and the total image set to 25 MiB.
Remote URLs, root escapes, SVG, and unsupported formats are rejected.

## Project commands

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the local playground |
| `npm test` | Run lexer, parser, semantic, runtime, example, and CLI helper tests |
| `npm run build` | Type-check, compile the CLI, and build the playground |
| `npm run golden` | Compare Chromium canvas pixels with checked-in baselines |
| `npm run accessibility` | Run the Chromium WCAG A/AA and keyboard accessibility suite |
| `npm run build:cli` | Compile only the CLI |
| `npm run motif -- check file.motif` | Validate a program |
| `npm run motif -- build file.motif` | Write a standalone HTML animation |
| `npm run motif -- fmt file.motif` | Format a Motif source file |
| `npm run motif -- fmt --check file.motif` | Check formatting without writing |
| `npm run motif -- dev file.motif` | Start a live-reloading local preview |

CLI export supports static snapshots and animated files:

```sh
motif export study.motif --format svg --time 1250
motif export study.motif --format png --time 1250
motif export study.motif --format gif
motif export --check-tools --format webm
```

`--time <milliseconds>` sets the animation time for PNG/SVG snapshots and
defaults to `0`. `--check-tools` reports detected Chrome/Chromium/Edge,
ffmpeg, and ffmpeg encoder availability without requiring an input file.
`--check-tools` can also be used with input to check that format's tools.
PNG/GIF/WebM/MP4 export requires a system Chrome/Chromium/Edge executable;
GIF/WebM/MP4 also requires system ffmpeg. WebM requires ffmpeg's
`libvpx-vp9` encoder and MP4 requires `libx264`.

