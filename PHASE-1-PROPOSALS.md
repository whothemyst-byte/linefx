# LineFX Phase 1: language proposals

**Status: proposals for review.** These additions are not part of the v1
grammar and have not been implemented. Each item needs approval before its
Phase 3 implementation. Syntax below is illustrative; approved syntax will be
specified and tested with the corresponding feature.

## Design constraints

- Keep the language oriented around making motion and visual compositions,
  not general-purpose application programming.
- Preserve line-oriented statements and plain-English control flow where
  practical. Use punctuation only where it materially improves literals or
  structured values.
- Keep core semantics deterministic and available in both Node and browsers.
  Any browser-only capability must enter through an explicit runtime adapter.
- Apply explicit resource limits to user-controlled data and loops. No
  feature may introduce implicit network access or arbitrary JavaScript.

## Proposed additions

### 1. Lists

**Recommendation:** Add ordered, zero-based list values with literal syntax
and explicit mutation:

```linefx
canvas 640 640
let palette be [coral, ivory, gold]
let accent be palette at 0
set palette at 1 to midnightblue
add coral to palette
```

Lists preserve insertion order and may contain numbers, strings, booleans,
and nested lists; records can be list elements after that feature is approved.
Indexes must be integers in range; invalid reads or writes are runtime
diagnostics. Apply the same bounded-value budget used for records rather than
allowing unbounded allocation. This is more useful for generative layouts than
a fixed tuple, while avoiding a larger suite of iteration helpers at the
outset.

**Leave out:** comprehensions, slicing, list methods, and implicit iteration
over an unbounded or externally supplied collection.

### 2. Records

**Recommendation:** Add named-field record literals, dot field reads, and
`set` field updates:

```linefx
canvas 640 640
let card be { title: "LINEFX", tint: coral }
let isMotif be card.title == "LINEFX"
circle badge at center size 120 color card.tint
set card.tint to gold
```

Field names are identifiers, fields retain declaration order, and missing
field reads or writes are errors rather than silently creating misspelled
fields. Records have no prototype, methods, or inheritance. Literal
punctuation is a deliberate trade-off for concise data definitions; field
access remains familiar and statically parseable.

**Leave out:** computed keys, methods, classes, and arbitrary host objects.

### 3. Reusable components

**Recommendation:** Add a declarative `component` definition that expands
into an independently targetable group instance:

```linefx
canvas 640 640
component badge(label, tint)
  circle back at center size label color tint
end
place badge(120, coral) as hero at 320 320
```

Component-local coordinates are relative to the instance origin. Each
placement gets a unique instance identity, so transforms do not accidentally
affect every use of a component definition. Parameters are ordinary LineFX
values; this initial proposal uses numeric and color parameters and does not
add dynamic text interpolation. Reusing the existing drawing functions would
be smaller, but would not provide instance identity or reliable per-instance
group transforms.

**Leave out:** slots, inheritance, dynamic component loading, lifecycle
callbacks, and arbitrary UI-widget behavior.

### 4. Modules and imports

**Recommendation:** Add explicit exports and relative `.lfx` imports:

```linefx
canvas 640 640
import { palette, drawMark } from "./brand.lfx"
call drawMark(palette)
```

`brand.lfx` must explicitly export both imported names. Resolve imports only
through a project-provided source/asset loader. The CLI resolves relative
files beneath the project root; the browser receives an explicit virtual-file
map. Reject remote URLs, paths escaping the project root, duplicate exports,
and import cycles with diagnostics. Standalone builds bundle the resolved
dependency graph.

This keeps builds reproducible and avoids implicit fetching. A package
registry, remote imports, dynamic imports, and general-purpose module
resolution are deliberately out of scope.

### 5. Time and frame values

**Recommendation:** Preserve milliseconds and existing `ms`/`s` literals,
then add an explicit frame rate and frame-duration unit:

```linefx
canvas 640 640
frame rate 60
circle moon at 320 320 size 40
animate moon x to 200 over 24 frames
```

Expose read-only `time` (elapsed milliseconds) and `frame` (integer frame
index) in animation expressions. Define conversion as
`frame duration = 1000 / configured frame rate`; use 60 fps when no rate is
specified. `frame rate` appears after `canvas` and before statements that use
time values. Rendering at a given time and frame rate must produce the same
result regardless of display refresh rate.

**Leave out:** wall-clock scheduling, audio synchronization, variable-rate
timelines, and automatic frame dropping. These values describe deterministic
composition time, not a real-time application clock.

### 6. Mouse and keyboard input

**Recommendation:** Make a snapshot of input state available to expressions:

```linefx
canvas 640 640
circle cursor at mouse x mouse y size 24 color coral
if key "Space" is down
  background midnightblue
end
```

The browser adapter listens only while the preview is active and maps pointer
coordinates into canvas pixels. The compiler/runtime core accepts an explicit
input snapshot; Node and standalone rendering use a documented neutral
snapshot unless a caller supplies one. A program cannot register listeners,
read arbitrary window state, or access device data beyond the documented
mouse/key snapshot.

**Leave out:** global hotkeys, text entry, gamepad, clipboard, and persistent
input recording in the first input proposal.

### 7. Gradients

**Recommendation:** Add named linear and radial gradient resources with
ordered color stops and normalized coordinates:

```linefx
canvas 640 640
gradient sunset
  linear from 0 0 to 1 1
  stop 0 coral
  stop 1 gold
end
circle sun at center size 240 fill sunset
```

Coordinates are local to the shape bounds, so a gradient can be reused on
different-sized shapes. Stops must be ordered or normalized deterministically;
invalid offsets and colors produce diagnostics. This is more reusable than
embedding raw Canvas gradient calls in each shape.

**Leave out:** conic gradients, arbitrary blend modes, and animated stop
definitions in the first gradient proposal.

### 8. Images

**Recommendation:** Support local raster assets through explicit project
assets:

```linefx
canvas 640 640
image poster "assets/poster.webp" at center width 480 height 640
```

The editor supplies local files through its asset map; CLI builds resolve
relative assets beneath the project root. Standalone HTML embeds validated
assets. Initially accept PNG, JPEG, and WebP, with documented per-file and
total byte limits. Do not fetch arbitrary URLs. Reject or separately
sanitize SVG rather than treating it as a safe raster image.

**Leave out:** remote images, video textures, image editing, and implicit
filesystem access outside the selected project.

### 9. Paths and curves

**Recommendation:** Add a path block with line, quadratic, cubic, and close
commands, all expressed in local coordinates:

```linefx
canvas 640 640
path ribbon at center fill coral stroke ivory 3
  move 0 0
  curve 20 -40 80 40 120 0
  line 100 60
  close
end
canvas 640 640
let diameter be clamp(60 + sin(90) * 20, 40, 100)
let shade be mix(coral, gold, 0.5)
circle button at center size diameter fill shade
```

Use the canvas nonzero fill rule initially and reuse existing shape styling,
opacity, and transforms. Validate command arity while parsing and cap the
number of path segments per program.

**Leave out:** boolean path operations, arbitrary SVG path-string parsing,
and per-node path animation in the first proposal.

### 10. Math and color standard library

**Recommendation:** Extend pure built-ins with common numeric helpers
(`abs`, `min`, `max`, `clamp`, `floor`, `ceil`, `round`, `sqrt`, `sin`,
`cos`, `lerp`) and color constructors/mix helpers (`rgb`, `hsl`, `mix`,
`lighten`, `darken`). Trigonometric inputs remain degrees to match LineFX's
angle convention. Color interpolation uses sRGB and returns a canonical
CSS-compatible color value. Validate arity, finite values, and documented
ranges; functions remain deterministic and cannot call host APIs.

**Leave out:** arbitrary code evaluation, user-defined native functions, and
a broad statistics, physics, or matrix library.

## 1.x versioning and compatibility proposal

- Use Semantic Versioning for the package and language release line. Patch
  releases fix defects without intentionally changing valid-program
  behavior; minor releases add syntax, standard-library entries, or tooling
  features; breaking language or documented public-API changes require 2.0.
- Treat the audited post-Phase-0 v1 grammar and behavior as the compatibility
  baseline. Existing valid `.lfx` programs must continue to parse and render
  equivalently throughout 1.x, except for documented security fixes.
- New syntax should not invalidate existing identifiers merely by reserving a
  new keyword; use contextual recognition or an explicit migration path.
- Publish a small, explicit public API surface. Treat AST/IR node layouts,
  internal package paths, and compiler implementation details as private
  unless separately documented.
- Do not remove deprecated 1.x syntax within 1.x. Document replacements and
  keep deprecated forms working until a major release, except where a
  security issue requires a documented exceptional fix.

## Deliberately outside this proposal set

LineFX remains a language for visual compositions, not a general-purpose
application or systems language. This proposal set does not include arbitrary
JavaScript, threads, network services, a package registry, unrestricted file
access, database access, or a backend requirement for the playground.

## Approval and implementation boundary

Review these recommendations as a set or feature by feature. Approval
authorizes Phase 3 design/implementation for the approved item only. Before
implementation, settle any syntax or semantic choices that remain open; then
update `SPEC.md`, examples, docs, and tests together with that feature.
