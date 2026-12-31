# LineFX vision and unified language design

**Status: Direction accepted; poster and overlay features are implemented in
Phase 4.** The current normative language is in [`SPEC.md`](SPEC.md). Video
editing remains a future phase.

## Product direction

LineFX is one creative language for static posters, social graphics, animated
posters, transparent video elements, and complete video edits. A project does
not switch to a different grammar when its output changes from a still image
to a video.

The shared model is a canvas plus time-addressable visual layers and, for
editing, audio tracks. Shapes, text, images, layouts, transforms, and
animations keep the same meaning in every project. Video clips and audio add
timeline media; they do not create a separate composition language.

## One composition model

- Every project declares one canvas, with either explicit pixel dimensions or
  a named size preset.
- Elements draw in declaration order. Existing `at` positions and transforms
  remain the basic spatial model.
- The timeline uses milliseconds and the existing frame-rate/time model.
  A static export samples the composition at a requested time (zero by
  default); an animated export samples the same composition over time.
- Output format is an exporter choice, not a language mode. The same `.lfx`
  source can produce a still, standalone HTML, transparent element, or video
  when its contents and the selected exporter support that result.
- Local assets are explicit project files. Font loading, images, and video
  must not introduce implicit network requests or execute host code.

This keeps the source reusable and gives agents one place to learn about
position, styling, timing, layering, and media.

## Size presets

Keep `canvas width height` for exact and print dimensions. Add a single
alternative form, `canvas preset name`, with these fixed pixel sizes:

| Preset | Dimensions | Typical use |
| --- | ---: | --- |
| `square` | 1080 × 1080 | Square social post |
| `portrait` | 1080 × 1350 | Portrait social post |
| `story` | 1080 × 1920 | Story, reel, or short |
| `landscape` | 1920 × 1080 | Video and landscape graphic |

Proposed example:

```linefx
canvas preset story
```

Presets are stable aliases for pixel dimensions, not platform names or
responsive layouts. Existing numeric canvas declarations remain unchanged.
Do not silently crop or change a program's aspect ratio when exporting.

## Named layout regions

Add simple named rectangular regions as reusable coordinate frames. A layout
is defined in canvas pixels; elements opt into it with `in name`, then use the
same `at` positions they already use:

```linefx
canvas preset story
layout safe at 64 96 width 952 height 1728

text headline "Make it move." in safe at top center size 96 color ivory
circle accent in safe at bottom right size 48 color coral
```

Within a region, numeric positions and edge/center anchors are relative to its
top-left and dimensions. Shape sizes remain in pixels. Regions are
non-rendering; overlap is allowed, and a region does not clip or constrain its
elements. This first version deliberately avoids a CSS-like flow engine,
automatic responsive reflow, and a constraint solver; those would make output
less predictable.

## Typography and custom fonts

Text keeps its current syntax and gains optional font-family and numeric weight
clauses. The default weight is `400`. Use the same `weight` clause for built-in
and registered families; numeric CSS-compatible weights avoid parallel
`bold`/`normal` spellings.

```linefx
canvas preset square
font "Brand Sans" weight 400 from "fonts/brand-regular.woff2"
font "Brand Sans" weight 700 from "fonts/brand-bold.woff2"

text title "LINEFX" at center size 96 color ivory font "Brand Sans" weight 700
```

The proposed valid weight range is 100–900 in increments of 100. A font
declaration registers one local font file for one family/weight pair; duplicate
pairs are errors. Built-in `sans`, `serif`, and `mono` families need no
declaration. Existing text without font clauses continues to render with the
current browser sans-serif default and weight 400.

Initially support local WOFF2, TTF, and OTF assets only. Standalone output
embeds validated font data. Remote font URLs, arbitrary CSS, implicit system
font discovery, and automatic synthetic bolding are out of scope. Missing or
unsupported files must be explicit diagnostics.

Proposed per-text form:

```text
text [name] string [in layout] at position size expression style
     [font string] [weight integer]
```

## Still, motion, and video outputs

The source does not declare `poster`, `overlay`, or `video` modes. The
composition's content and selected exporter determine the result:

| Work | Shared language model | Output selection |
| --- | --- | --- |
| Static poster | Canvas, layout, shapes, text, images | PNG or SVG snapshot |
| Social post | Same model plus a size preset | PNG or SVG snapshot |
| Animated poster | Same model plus animations/timeline | HTML, GIF, WebM, or MP4 |
| Transparent video element | Same model with transparent canvas background | Alpha-capable output such as WebM |
| Full video edit | Same model plus video clips, audio, scenes, transitions, captions | WebM or MP4 |

The exact format/codec support remains an exporter concern. In particular,
MP4 does not carry alpha; LineFX must report that rather than silently
flattening a transparent composition.

## Video-editing syntax direction

Video editing extends the same canvas and timeline with explicit local media,
named scenes, and audio tracks. Text captions are ordinary text layers with a
visible time range, so their font, layout, color, and animation use the same
rules as poster text.

Illustrative syntax only:

```linefx
canvas preset landscape
frame rate 30
duration 8s

scene opening for 3s
  clip shot from "media/shot.mp4" trim 1s to 4s
  text caption "A clear first line." at bottom center size 32 color ivory from 500ms to 2500ms
end

scene endcard for 2s
  text endTitle "LineFX" at center size 72 color ivory
end

audio score from "media/score.wav" at 0s volume 0.3
transition opening to endcard fade over 500ms
```

The eventual timeline model must define clip trim bounds, source-to-timeline
time mapping, scene ordering, transition overlap, audio gain/fades, caption
timing, and deterministic behavior when seeking directly to a frame. Export
must preserve frame accuracy and test audio sync. This proposal does not
authorize the feature implementation; video editing is a later stage.

## Compatibility and deliberate limits

- Existing valid `.lfx` programs and current v1 semantics remain unchanged.
- New grammar is additive; no keyword or property changes an existing meaning.
- `.motif` compatibility remains a file-loading concern with its existing
  deprecation warning; it does not introduce a second language dialect.
- LineFX remains a creative language, not a general-purpose application,
  systems, or scripting language.
- No remote imports/assets, arbitrary JavaScript, 3D renderer, live camera
  capture, plugin execution, or automatic responsive redesign is proposed.
- The 1.x compatibility promise remains: compatible additions may be
  introduced in minor releases; breaking syntax or semantic changes require
  a major release.

## Stage boundaries

Phase 3 delivered agent-oriented CLI tooling. Phase 4 implements presets,
layout regions, numeric font weights, local font assets, poster examples, and
transparent PNG/WebM export. Video clips, audio, scenes, transitions, and
timed captions remain a separate future phase and must receive their own
specification, tests, examples, and documentation before implementation.
