# LineFX decisions

## Rename from Motif

- The product, CLI, npm package, and GitHub repository are named **LineFX**;
  new source files use `.lfx`.
- The name check found no exact `linefx` npm package or GitHub repository in
  the preliminary searches, but `linefx.com` is registered and an exact
  "Line FX" Figma effects plugin exists. These are accepted discovery conflicts,
  not trademark clearance; see `NAME-CHECK.md`.
- Existing `.motif` files and relative `.motif` imports remain loadable and
  emit `LINEFX-W001` warnings. New files default to `.lfx`.
- Existing `motif` CLI and renderer/API names remain compatibility aliases
  where applicable. Canonical diagnostics use `LINEFX-*`; callers may still
  recognize the old `MOTIF-*` identifiers.
- Historical sections below describe the original Motif v1 design and release.
  Their old names and diagnostic identifiers are retained as a decision record.

## Original Motif v1 design decisions

## Language

- Programs are newline-separated and indentation-insensitive; blocks close
  with `end`. This keeps examples readable while making parsing predictable.
- A trailing backslash outside strings/comments continues the next physical
  line. The continuation newline is removed and token locations remain the
  original physical line/column. This supports expression wrapping without
  changing statement boundaries.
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

## Phase 0 audit decisions

- Hex colors may be bare (`#f08`) or quoted (`"#ff0088"`); quoted values must
  contain exactly three or six hexadecimal digits. Arbitrary quoted strings
  are not colors.
- Stroke width is optional and positional after its color:
  `stroke coral 3`. The removed `stroke coral width 3` form is rejected, so the
  width keyword remains unambiguous in rectangle syntax.
- An unnamed `animate property to value ...` targets the most recently created
  shape instance at the point where the statement runs. If none exists, the
  runtime reports an error. Named animations and transforms target every
  instance created with that name.
- Every execution of a shape declaration creates another instance, including
  when the statement is inside a loop or function. Instances remain in draw
  order and share the declaration's name for named targeting.
- Variables are dynamically typed as numbers, strings, or booleans. Numeric
  contexts reject strings and booleans; `+` concatenates if either operand is
  a string. Equality is strict; ordering is numeric or lexical for matching
  types. Conditions use truthiness (`false`, zero, and the empty string are
  false). Divide and modulo by zero are errors.
- Each block has lexical scope. `let` declares in the current block; `set`
  updates the nearest enclosing binding. A function sees parameters and its
  own locals only, never outer or caller variables. Function declarations are
  hoisted across the whole program, including nested and unexecuted blocks.

## Phase 1 proposal status

- `PHASE-1-PROPOSALS.md` contains recommendations for the ten requested
  language additions. They remain proposals, not accepted grammar or runtime
  behavior, except gradients and paths were approved and implemented. Gradients
  are named linear/radial resources with normalized local coordinates; paths
  use local-coordinate blocks with parser-validated command arity.
- Recommended 1.x promise: patch releases fix defects, minor releases add
  compatible syntax/API, and breaking changes require 2.0. Existing valid
  post-Phase-0 programs remain compatible throughout 1.x, except for
  documented security fixes. Do not remove deprecated syntax during 1.x.
  This compatibility proposal is awaiting review with the Phase 1 proposals.
- The user confirmed MIT for the Phase 7 license file. No license file is
  added during Phase 1.
- Keep the current product/package name until the Phase 7 availability report
  and user choice. Release preparation is authorized; public npm publishing
  is not authorized and requires a separate approval.

- Paths are accepted as local-coordinate blocks with `move`, `line`,
  `quadratic`, `cubic`, `close`, and `curve` as a cubic alias. Path fills use
  the Canvas2D nonzero rule. Command arity is parser-validated and programs
  are capped at 1,000 path segments.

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

- CLI PNG/GIF/WebM/MP4 export keeps Chrome/Chromium/Edge and ffmpeg as system
  dependencies. Browser rendering is required for accurate canvas snapshots,
  while ffmpeg provides deterministic image-sequence encoding; bundling either
  runtime would substantially enlarge the package and create platform-specific
  native/binary maintenance. Mitigation: `motif export --check-tools --format
  <format>` reports discovery and encoder availability, and export errors name
  the missing executable or encoder. Install Chrome/Chromium/Edge and a full
  ffmpeg build, or set those executables on PATH. Exit when the CLI can use
  platform-neutral embedded browser/encoder runtimes without unacceptable
  package-size or maintenance cost.

## Phase 4 tooling start

- `motif new <name.motif>` creates a starter program beneath the current
  project root. It appends `.motif` when omitted and refuses to overwrite an
  existing file. This is the first Phase 4 CLI capability.

- `motif fmt <file.motif>` writes deterministic source formatting. It preserves
  comments, uses two-space block indentation, and puts block endings on their
  own line. `--check` reports a non-zero exit without writing.
- `motif dev <file.motif>` starts a local built-in HTTP server and serves a
  standalone HTML preview. It watches `.motif` and supported raster asset
  changes beneath the project root, rebuilds with the existing project loader,
  and reloads browsers through SSE. The server and preview use Node/browser
  built-ins only and have no runtime dependency.

- The Phase 4 language server is a minimal JSON-RPC LSP over stdin/stdout.
  It uses Node built-ins and the existing compiler core, publishes compiler
  diagnostics, and provides hover, completion, document symbols, and
  formatting. It deliberately has no runtime dependency and no general
  workspace/project index; completion is keyword/built-in focused and
  document symbols come from the compiler AST. Open-document declarations and
  workspace symbols are added to completion; workspace folders supplied by
  `initialize` are indexed for `.motif` files using Node filesystem APIs,
  symlink traversal is skipped, and reads remain beneath each workspace root.
  Semantic tokens use a static legend for keywords, built-ins, numbers,
  colors, strings, and comments.
- The VS Code extension uses the VS Code API directly rather than
  `vscode-languageclient`, keeping the extension dependency-free. It launches
  the workspace `dist-cli/tools/lsp.js` when present and otherwise uses a
  bundled `server/dist-cli` copy. The extension contributes syntax grammar,
  snippets, and the LSP-backed providers.
- The playground gallery lists every numbered `.motif` example. The support
  `brand.motif` module is not a standalone gallery item because it is imported
  by the modules example.
- Playground sharing uses a URL hash payload (`#p=<version-prefix><url-safe-base64>`).
  New payloads gzip-compress UTF-8 source in the browser, then URL-safe base64
  encode it; older uncompressed payloads remain readable for compatibility.
  Decoding is local and requires no backend or runtime dependency. External
  browser/platform URL length limits remain a constraint, so links over 8,000
  characters are rejected with a clear shorter-program prompt.
- The current playground source is autosaved to localStorage and restored
  automatically on a later visit. A valid hash share has priority over
  autosave. Storage can be unavailable or quota-limited in private/restricted
  browser contexts. Save/load failures notify once and the playground continues
  usable in-memory; subsequent edits remain available in the current tab.

## Phase 6 documentation

- The documentation website is a static Vite SPA with hash routing. It uses
  no backend or runtime dependency. Pages cover install, tutorial, language
  reference, standard library, error codes, cookbook, and playground.
- The playground is linked at `/playground/`; deployment should serve the
  existing root playground build at that path.
- The example gallery reaches 30 numbered standalone programs. The support
  `brand.motif` module remains a support file, not a gallery item.

## Phase 8 release preparation

- Alpha, beta, and 1.0 are release gates, not publication approvals. Alpha
  0.x proves the core language, CLI check/build, playground, 30 examples,
  tests, and production build. Beta 0.x proves Phase 4 tooling, Phase 5
  quality/safety, the documentation website, cross-platform CI, and
  open-source files. 1.0 requires public package installation, a tutorial,
  export, bug reporting, trademark clearance, MIT licensing, and security.
- Release preparation may create plans, notes, checklists, demo/launch
  text, and local commits. It does not authorize npm publishing, pushing,
  deployment, GitHub release creation, or any public repository change.
- The release plan records objective evidence and named owners for every
  exit criterion. A criterion is complete only when its evidence is
  reproducible from a clean checkout; an external dependency or unresolved
  legal/name decision is a documented risk, not a silent pass.
- The current package remains private and the current repository remains
  unchanged publicly. Public package install and trademark clearance are
  explicit 1.0 gates, not assumptions made during Phase 8 preparation.

## Phase 5 quality and safety

- Phase 5 begins with adversarial untrusted-file safety and bounded fuzz
  coverage. Golden-image, cross-browser, and accessibility suites follow
  only after the safety harness is stable.
- Golden-image tests compare deterministic canvas output at fixed times and
  sizes; failures require an intentional visual baseline update.
- Phase 5 uses Playwright Chromium to render generated Motif JavaScript into
  a real 320×320 canvas at a fixed 1250 ms time and compare canvas screenshots
  with checked-in baselines. The suite has two cases: shapes/gradients/
  animation and paths/curves. Baseline updates require a reviewed intentional
  visual change. CI installs Chromium and runs `npm run golden`.
- Fuzz runs are bounded by input size, iterations, and execution time. A fuzz
  failure must reproduce with a minimal source sample and a regression test.
- Cross-browser CI covers Chromium, Firefox, and WebKit where browser
  binaries are available; external browser dependencies are documented.
- The Phase 5 cross-browser Playwright suite runs the playground in
  Chromium, Firefox, and WebKit through a local Vite server. It checks the
  20-example gallery, editor/canvas/diagnostic UI, pointer input, localStorage
  autosave restore, and hash-share loading. CI installs Chromium, Firefox,
  and WebKit binaries with system dependencies before running the suite.
- The Phase 5 accessibility suite runs Playwright Chromium through the local
  Vite server and uses AxeBuilder for WCAG 2A/2AA checks. Serious and critical
  violations fail the suite; actual violations are fixed rather than waived.
  It also checks keyboard tab order, visible focus, example button names/current
  state, polite live diagnostic announcements, and the canvas label. CI installs
  Playwright Chromium and runs `npm run accessibility`; external Chromium
  remains a documented browser dependency.

- Phase completion reports may list risks only when a risk is genuinely
  unavoidable/external or an intentional design tradeoff. Each listed risk
  must explain why it remains and include a mitigation and an exit criterion.
  Avoidable defects, incomplete implementation, and unverified behavior are
  fixed or explicitly deferred with a concrete owner/next step, not reported
  as phase risks.

## Phase 2 architecture

- The portable compiler pipeline lives in `src/compiler-core/`; canvas
  execution and standalone renderer generation live in `src/runtime/`. The
  facade in `src/compiler-api.ts` connects them for the browser and CLI.
- The core is type-checked with only the ES standard library and no DOM or
  Node ambient types. It accepts source text and returns a typed IR, generated
  JavaScript data, and a Source Map v3 object.
- Stable diagnostics use `MOTIF-L`, `MOTIF-P`, `MOTIF-S`, and `MOTIF-R`
  prefixes for lexing, parsing, semantic analysis, and runtime failures.
  Codes remain stable through 1.x; messages and suggestions may be improved.
- Recoverable lexer and parser errors are collected per run. Recovery skips
  the malformed source line to continue producing useful diagnostics.
- CI uses fixed, intentionally generous regression ceilings: under 500 ms
  median to compile 500 shapes, and under 33.33 ms average to interpret a
  500-shape mock-canvas frame. These isolate compiler/runtime overhead from
  real browser rasterization.

## Phase 3 lists

- Lists are ordered, zero-based values. Literal syntax is `[item, item]`;
  reads use `list at index`; writes use `set list at index to value`; and
  `add value to list` appends.
- Lists may contain numbers, strings, booleans, named colors, and nested
  lists. Named colors are resolved as list values, while unknown identifiers
  remain unknown variables.
- A list index must be a finite integer in range. Reading or writing a
  non-list target, or using an invalid index, is a runtime diagnostic.
- The generic data budget is 10,000 values including nested list elements.
  Creating or appending a list beyond that budget reports `MOTIF-R014`.
  This budget will be shared by later record data when records are added.

## Phase 3 records

- Records are ordered named-field values with `{ field: value }` literals.
  Dot access reads `record.field`; `set record.field to value` updates an
  existing field. Missing fields are runtime diagnostics.
- Record fields may contain numbers, strings, booleans, named colors, lists,
  and nested records. Lists may contain records.
- Records use null-prototype objects in the runtime, so no host prototype,
  method, or inherited property can be read.
- The 10,000-value data budget applies to each record and nested value,
  including nested lists and records. Replacing a field checks the resulting
  record budget before mutation.

## Phase 3 components

- `component name(parameters) ... end` declares a reusable group. Parameters
  are ordinary Motif values and have no dynamic text interpolation behavior.
- `place component(arguments) as identity at x y` creates a placement.
  Placement identities are unique and targetable by transforms and animation.
- Component body coordinates are relative to the placement origin; `center`
  is the placement origin. Component body shape names are local and prefixed
  per placement.
- Component bodies are declarative groups, not dynamic UI widgets. Nested
  component definitions and placements are excluded from this initial slice.

## Phase 3 modules

- `export { name, name }` explicitly publishes names. `import { name } from
  "./file.motif"` imports only those names. Imported names are ordinary
  variables/functions/components in the importing program.
- Relative `.motif` imports resolve through a project source loader. The CLI
  resolves beneath `process.cwd()`; browser callers pass a virtual-file map.
  Remote URLs and paths escaping the project root are rejected.
- A module graph is acyclic. Duplicate exports, missing exports, missing
  files, and cycles are diagnostics. Each module is namespaced internally so
  declarations do not collide across files.
- Standalone HTML embeds the resolved dependency graph. Module loading never
  performs network access or executes arbitrary JavaScript.

## Phase 3 time and frames

- `frame rate 60` is a top-level statement after `canvas` and before statements
  that use time values. A single frame rate is allowed; omission defaults to
  60 fps.
- A frame-duration literal uses `frames` and converts to
  `count * 1000 / configured frame rate` milliseconds.
- `time` is elapsed milliseconds and `frame` is the integer frame index at the
  requested render time. Both are read-only built-in animation-expression
  values. Rendering at a given time and frame rate is deterministic across
  display refresh rates.

## Phase 3 standard library

- The approved Phase 1 math/color slice adds only the documented pure
  `abs`, `min`, `max`, `clamp`, `floor`, `ceil`, `round`, `sqrt`, `sin`,
  `cos`, `lerp`, `rgb`, `hsl`, `mix`, `lighten`, and `darken` built-ins.
- Trigonometric inputs are degrees. Numeric inputs are finite. `sqrt`
  requires a non-negative value, `clamp` requires minimum <= maximum, and
  `lerp` t is 0–1. RGB channels are 0–255, HSL hue is 0–360,
  saturation/lightness are 0–100, and mix/lighten/darken amounts are 0–1.
- Color helpers accept complete standard CSS names, 3/4/6/8-digit hex colors,
  and helper results. `mix` interpolates encoded sRGB channels directly.
  `lighten`/`darken` adjust HSL lightness by percentage points. Outputs are
  canonical lower-case CSS hex, using 8-digit alpha hex when alpha is not
  opaque. The complete CSS named-color RGB table is embedded and deterministic,
  with no host canvas or CSS parser dependency.

## Phase 3 mouse and keyboard input

- `mouse x` and `mouse y` are contextual input expressions; `mouse` remains
  an ordinary identifier when it is not followed by `x` or `y`.
- `key "Space" is down` is a contextual input expression. Key names are
  browser `KeyboardEvent.code` values, so the illustrative `"Space"` name
  maps to the Space key.
- An input snapshot has `{ mouse: { x, y }, keys: ReadonlySet<string> }`.
  Core execution accepts the snapshot explicitly. `NEUTRAL_INPUT_SNAPSHOT`
  has mouse 0/0 and an empty key set.
- Node `execute`/`CompiledMotif.render` and standalone `renderMotif` use the
  neutral snapshot by default. A caller may supply a snapshot.
- The playground attaches pointer/key listeners only while preview playback
  is active. Pointer movement is mapped from the canvas CSS rectangle to
  canvas pixels. Pause detaches listeners and resets the snapshot.
- Input expressions expose only the documented mouse/key snapshot. Programs
  cannot register listeners or read arbitrary window/device state.

## Phase 3 gradients

- Named `gradient name linear from x y to x y ... end` and
  `gradient name radial at cx cy radius r ... end` resources are accepted.
- Linear/radial coordinates and radial radius are normalized local values from
  0 to 1. Local coordinates map to the current shape bounds, and radial radius
  is relative to the smaller shape dimension.
- Stops are source-ordered in the AST but rendered in ascending offset order.
  Duplicate offsets retain source order and the last Canvas `addColorStop`
  value wins deterministically. Offsets must be finite 0..1.
- Invalid offset literals, coordinates, and stop colors are semantic
  diagnostics. Variable-derived invalid offsets/colors/coordinates report
  runtime diagnostics.
- Gradients resolve in fill/stroke paint, including line stroke and text
  fill/stroke. Shape bounds are local to each shape instance.

## Phase 3 images

- `image name "assets/poster.webp" at center width 480 height 640` declares a
  named raster shape. Width/height are target bounds and aspect ratio is
  preserved by fitting the raster inside them.
- Asset paths are project-root-relative. Remote URLs, absolute paths, and
  paths containing root escapes are rejected. The browser asset map supplies
  local files; CLI builds read beneath `process.cwd()`; standalone HTML embeds
  validated data URLs.
- PNG, JPEG, and WebP are accepted only after base64 data URL signature
  validation. SVG and unsupported formats are rejected. A file is limited to
  10 MiB and the project image set to 25 MiB.
- Missing assets are compile failures. A direct runtime IR with missing assets
  reports `MOTIF-R020`. Image loading is asynchronous in browsers; loaded
  rasters are cached per canvas and redraw on load.

## Phase 4 posters, layouts, fonts, and overlays

- Keep one `.lfx` composition model for still graphics, animated posters,
  transparent elements, and future video edits. Output format stays an
  exporter choice; this phase does not add video editing.
- Canvas presets are fixed pixel aliases: square 1080×1080, portrait
  1080×1350, story 1080×1920, and landscape 1920×1080. Existing explicit
  dimensions remain unchanged, and exports never crop implicitly.
- Layout regions are top-level, named, non-rendering coordinate frames.
  Shapes opt in with `in name`; positions and anchors are relative to the
  region, but shape dimensions remain pixels. No clipping, flow, or responsive
  constraint behavior is implied.
- Text weight is a static numeric CSS weight, 100–900 by hundreds, defaulting
  to 400. Built-in `sans`, `serif`, and `mono` families need no declaration.
  Custom local WOFF2, TTF, and OTF font assets are registered by family and
  weight. Duplicate registrations, missing files, bad signatures, and
  unsupported extensions are errors; remote fonts are excluded.
- The browser waits for custom font loading before rendering; standalone HTML
  embeds fonts, and SVG snapshots embed font-face data. The CLI's PNG and WebM
  exports accept `--transparent`; only those formats are allowed by this
  option. A source `background` remains opaque. Transparent WebM uses VP9
  alpha (`yuva420p`, `alpha_mode=1`, and alt-ref disabled); MP4 is rejected
  because it cannot preserve alpha.
- Tests and gallery examples cover poster layout, animated poster, font
  declaration/rendering, and transparent lower-third output.

- Video clips, scenes, audio, transitions, and timed captions remain future
  work; require deterministic frame seeking and audio-sync tests when designed.

## Phase 5 video-editing decisions

- Keep all timeline times in milliseconds. Scene durations, clip trims, audio
  placement, caption ranges, transitions, and output duration use the existing
  `ms`/`s` literals; no second frame clock is introduced.
- Scenes are declared in order and play sequentially. A scene has one explicit
  duration and may contain several full-canvas video clips; its clips play
  sequentially in declaration order. Clip audio is muted so the audio mix is
  explicit and reproducible.
- Video clips are trimmed with source in/out times. Each clip fills the canvas
  with a centered aspect-preserving cover crop. A scene shorter than its clip
  sequence trims the sequence; a longer scene holds its final frame.
- The only v1 scene transition is a fade between adjacent named scenes. Its
  duration overlaps the two scenes and cannot exceed either scene's duration.
  Total duration is the scene durations minus transition overlaps.
- Audio statements create independent local tracks with a timeline start,
  optional source trim, and linear gain from 0 to 1. Tracks are mixed
  additively and clipped to the output duration; clip audio, automatic
  ducking, and per-track effects are excluded.
- Timed text ranges use absolute composition time and remain ordinary text
  layers; existing styles, layouts, and animation semantics are reused.
- A `background` inside a scene is a scene-scoped backdrop and follows the
  scene's fade opacity. Transparent video compositing omits that backdrop so
  source footage remains visible beneath the scene artwork.
- Video/audio assets are local project-root-relative files only. The CLI keeps
  paths as files for FFmpeg instead of embedding large media into generated
  JavaScript; `lint` checks existence and symlink containment, while export
  reports missing or unsupported media explicitly.
- MP4/WebM video editing is performed by FFmpeg. A transparent canvas renderer
  supplies deterministic timed overlays; FFmpeg handles video transitions,
  audio mixing, and final muxing. Animated frame capture reuses one headless
  browser through a temporary loopback-only frame-transfer server instead of
  launching one browser per frame.
- Full source-video edits export to GIF, WebM, or MP4. GIF cannot include audio;
  WebM uses VP9/Opus and MP4 uses H.264/AAC. Source video/audio is not embedded
  into standalone HTML. SVG cannot represent source video; `snapshot` defaults
  to PNG for video timelines and uses FFmpeg to composite the requested frame.
  Transparent export is not allowed when opaque source video is present.
- Still poster/overlay behavior stays as-is. The `render` API and standalone
  HTML can render the visual overlay timeline, but cannot play local source
  video/audio; use CLI export for complete playback. Web export support is not
  part of this phase.

## Phase 3 AI tooling decisions

- `linefx docs` prints an embedded, compact reference so the command works
  offline from both the source checkout and the packaged CLI.
- `check --json` writes one JSON object to stdout with `ok` and a `diagnostics`
  array. Diagnostics include severity, stable code, line, column, message, and
  suggested fix. Compiler errors keep their existing codes; unreadable or
  out-of-root entry files use `LINEFX-T001`. Warnings are included without
  changing successful check exit status.
- `lint` reuses compiler asset validation, then inspects a time-zero SVG render.
  Contrast is checked only when the SVG exposes an opaque solid full-canvas
  background and solid opaque text color; thresholds are 4.5:1 below 24px and
  3:1 at or above 24px. Text width is estimated as 0.6em per character,
  transformed bounds are axis-aligned, and overlaps require at least 10% of the
  smaller estimated box. These layout findings are advisory, not font metrics.
- The static-output warning fires when the AST contains no `animate`, `time`,
  or `frame` construct. It explicitly treats static artwork as valid and is
  informational; no heuristic can infer intent reliably.
- `snapshot` defaults to an SVG file rendered by the existing Node SVG recorder,
  avoiding Chrome/FFmpeg for frame inspection. `--time` accepts integer
  milliseconds or seconds such as `250ms` and `2s`.
- `init [project-directory]` creates `AGENTS.md` and
  `.agents/skills/linefx/SKILL.md` only when both targets are absent. It never
  merges or overwrites existing guidance, including the repository's own
  contributor `AGENTS.md`.

## Phase 6 fresh-agent validation decisions

- Record concrete syntax traps in the offline reference and project-init
  templates: identifiers do not contain hyphens; line endpoints use `from` /
  `to`; polygon points are comma-separated pairs; stroke width follows its
  color; transforms are separate statements; and loops take `forever` or a
  count followed by `times`, never a duration.
- Text is centered horizontally and vertically at its position in v1; there is
  no text alignment clause. State this as a language gap rather than implying
  that a left-alignment option exists.
- Shape coordinates are center anchors. Layout clauses go between an optional
  shape name and `at`; the examples must show the exact placement syntax.
- CLI subcommands do not support `--help`; direct users to `linefx --help` and
  `linefx docs`. Document the distinct time formats: snapshot accepts time
  literals, export `--time` accepts integer milliseconds.
- The fresh-agent acceptance record is maintained in
  `PHASE-6-AGENT-TEST.md`; automated checks and lint are not a substitute for
  opening rendered frames and reviewing text fit.

## Public operations

- GitHub Issues stay enabled for public bug and feature reports. The bug
  template assigns the current repository owner, `@whothemyst-byte`, and
  `.github/CODEOWNERS` records the same current ownership. Governance documents
  issue disposition and a five-business-day best-effort initial-response
  target, not a service-level guarantee.
- Protect `main` with required pull requests and successful cross-platform,
  browser, fuzz, and package-smoke checks. Disallow direct/admin bypass and
  force-pushes; do not require a separate approval count while there is only
  one named maintainer.
- GitHub private vulnerability reporting is enabled. Suspected vulnerabilities
  are handled privately, prioritized, and coordinated for disclosure according
  to `SECURITY.md`.
- Dependabot checks npm and GitHub Actions weekly; GitHub vulnerability alerts
  and Dependabot security updates are enabled. Automated updates still require
  maintainer review of CI, license impact, and compatibility.
- Release artifacts require an annotated, signed version tag, a passing
  release workflow, and GitHub build-provenance attestations. Version approval
  and artifact evidence belong in the release record. Publishing and npm
  deprecation remain separate explicit approvals.
- Publish the static documentation site at the repository GitHub Pages URL and
  the playground beneath its `/playground/` path. Vite's `BASE_URL` keeps the
  website's playground links correct for both local root hosting and the
  repository's `/linefx/` Pages path.
