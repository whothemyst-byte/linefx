# LineFX language v1

LineFX is a small, line-oriented language for drawing reproducible 2D motion
graphics. A `.lfx` file is a program; running it creates a canvas scene.
Keywords are case-insensitive, names are case-sensitive, and each statement
starts on a new line. Indentation is optional. `//` begins a comment.
This is the normative current v1 grammar. The future unified creative-language
design in [`VISION.md`](VISION.md) is a proposal, not supported syntax.

## Grammar

The grammar below uses `newline` as a statement separator. Blocks end with
`end`; an `if` may have one `else` before its `end`.

```ebnf
program       = { statement, newline } ;
newline       = physical-newline | continuation, physical-newline ;
continuation  = "\" ; (* trailing outside strings/comments *)
block         = newline, { statement, newline } ;
statement     = canvas | layout | font | gradient | background | seed | duration | scene | clip
              | audio | transition | let | set | add | shape | transform
              | frame-rate | animate | sequence | parallel | loop | group | if
              | repeat | for | function | call | return | component | place
              | import | export ;
canvas        = "canvas", expression, expression
              | "canvas", "preset", preset-name ;
preset-name   = "square" | "portrait" | "story" | "landscape" ;
layout        = "layout", name, "at", position, "width", expression,
                "height", expression ;
font          = "font", string, "weight", number, "from", string ;
gradient      = "gradient", name, ("linear", "from", expression, expression,
                "to", expression, expression
              | "radial", "at", expression, expression, "radius", expression),
                stop, {stop}, "end" ;
stop          = "stop", expression, color ;
frame-rate    = "frame", "rate", expression ;
background    = "background", color ;
seed          = "seed", expression ;
let           = "let", name, "be", expression ;
set           = "set", name, ("to", expression
              | "at", expression, "to", expression
              | ".", name, "to", expression) ;
add           = "add", expression, "to", name ;
shape         = circle | rect | line | polygon | path | text | image ;
circle        = "circle", [name], [layout-clause], "at", position, "size", expression, style ;
rect          = "rect", [name], [layout-clause], "at", position, "width", expression,
                "height", expression, style ;
line          = "line", [name], [layout-clause], "from", position, "to", position, style ;
polygon       = "polygon", [name], [layout-clause], "at", position, "points",
                point, {",", point}, style ;
path          = "path", [name], [layout-clause], "at", position, style, newline,
                {path-command, newline}, "end" ;
path-command  = ("move" | "line"), expression, expression
              | "quadratic", expression, expression, expression, expression
              | ("cubic" | "curve"), expression, expression, expression,
                expression, expression, expression
              | "close" ;
text          = "text", [name], string, [layout-clause], "at", position,
                "size", expression, style, { text-style },
                ["from", expression, "to", expression] ;
duration      = "duration", expression ;
scene         = "scene", name, "for", expression, block, "end" ;
clip          = "clip", name, "from", string, "trim", expression, "to", expression,
                ["volume", expression], ["mute"] ;
audio         = "audio", name, "from", string, "at", expression, "volume",
                expression, ["trim", expression, "to", expression] ;
transition    = "transition", name, "to", name, "fade", "over", expression ;
image         = "image", [name], string, [layout-clause], "at", position, "width", expression,
                "height", expression ;
layout-clause = "in", name ;
style         = { fill-style | stroke-style | opacity-style } ;
fill-style    = ("color" | "fill"), color ;
stroke-style  = "stroke", color, [expression] ;
opacity-style = "opacity", expression ;
text-style    = ("font", string) | ("weight", expression) ;
position      = ("center" | "left" | "right"), ["top" | "center" | "bottom"]
              | ("top" | "center" | "bottom"), ["left" | "center" | "right"]
              | expression, expression ;
transform     = ("move", name, "by", expression, expression)
              | ("rotate", name, "by", expression)
              | ("scale", name, "by", expression) ;
animate       = "animate", [name], property, "to", expression, "over",
                expression, ["delay", expression],
                ["easing", easing] ;
property      = "x" | "y" | "size" | "width" | "height" | "opacity"
              | "rotation" | "scale" ;
easing        = "linear" | "ease in" | "ease out" | "ease in out"
              | "back" | "bounce" ;
sequence      = "sequence", block, "end" ;
parallel      = "parallel", block, "end" ;
loop          = "loop", ("forever" | expression, "times"), block, "end" ;
group         = "group", name, block, "end" ;
if            = "if", expression, block, ["else", block], "end" ;
repeat        = "repeat", expression, "times", block, "end" ;
for           = "for", name, "from", expression, "to", expression,
                ["step", expression], block, "end" ;
function      = "function", name, "(", [name, {",", name}], ")",
                block, "end" ;
call          = "call", name, "(", [expression, {",", expression}], ")" ;
return        = "return", [expression] ;
component     = "component", name, "(", [name, {",", name}], ")",
                block, "end" ;
place         = "place", name, "(", [expression, {",", expression}], ")",
                "as", name, "at", expression, expression ;
import        = "import", "{", name, {",", name}, "}", "from", string ;
export        = "export", "{", name, {",", name}, "}" ;
color         = name | hex-color | quoted-hex-color ;
hex-color     = "#", hex-digit, hex-digit, hex-digit,
                [hex-digit, hex-digit, hex-digit] ;
quoted-hex-color = string ; (* contents must match #rgb or #rrggbb *)
point         = expression, expression ;
expression    = logical-or ;
logical-or    = logical-and, {"or", logical-and} ;
logical-and   = equality, {"and", equality} ;
equality      = comparison, {("==" | "!="), comparison} ;
comparison    = term, {("<" | "<=" | ">" | ">="), term} ;
term          = factor, {("+" | "-"), factor} ;
factor        = unary, {("*" | "/" | "%"), unary} ;
unary         = ("+" | "-" | "not"), unary | postfix ;
postfix       = primary, {("at", expression) | (".", name)} ;
primary       = number | time | frame-literal | string | name | input-expression
              | call-expression
              | list-literal | record-literal | "true" | "false"
              | "(", expression, ")" ;
list-literal  = "[", [expression, {",", expression}], "]" ;
record-literal = "{", [name, ":", expression, {",", name, ":", expression}], "}" ;
call-expression = name, "(", [expression, {",", expression}], ")" ;
input-expression = ("mouse", ("x" | "y"))
                 | ("key", string, "is", "down") ;
number        = digits, ["." , digits], [exponent]
              | ".", digits, [exponent] ;
digits        = digit, {digit} ;
exponent      = ("e" | "E"), ["+" | "-"], digits ;
time          = number, ("ms" | "s") ;
frame-literal = number, "frames" ;
string        = '"', {character | escape}, '"' ;
escape        = "\\", ('"' | "\\" | "n" | "t") ;
name          = letter, {letter | digit | "_"} ;
digit         = "0" | "1" | "2" | "3" | "4" | "5" | "6" | "7" | "8" | "9" ;
hex-digit     = digit | "a" | "b" | "c" | "d" | "e" | "f"
              | "A" | "B" | "C" | "D" | "E" | "F" ;
letter        = "A"…"Z" | "a"…"z" | "_" ;
character     = ? any character except quote, backslash, CR, or LF ? ;
```

A trailing backslash outside strings and comments continues the next physical
line. The continuation newline is removed, so the two physical lines form one
logical statement. A backslash inside a string or comment is not a
continuation. Token locations remain the original physical line and column.
The formatter emits a trailing backslash for expression continuation and
indents continuation lines.

`canvas preset` accepts `square` (1080×1080), `portrait` (1080×1350),
`story` (1080×1920), or `landscape` (1920×1080). These are fixed pixel sizes;
the explicit `canvas width height` form remains available.

`layout name at position width w height h` declares a positive-sized,
top-level coordinate region. Declare layouts before shapes. They do not draw,
clip, or reflow content. A shape opts into a region with `in name`; numeric
positions and `center`, `left`, `right`, `top`, and `bottom` anchors then use
the region's origin and dimensions. Shape widths, heights, and sizes remain
canvas pixels.

Text may use `font "family"` and `weight number`. The weight defaults to 400
and must be a static multiple of 100 from 100 through 900. `sans`, `serif`,
and `mono` are built in. Other families require a prior declaration such as
`font "Brand Sans" weight 700 from "fonts/brand-bold.woff2"`. Local WOFF2,
TTF, and OTF files are supported; remote fonts are not.

## Paths and curves

Path commands are local coordinates relative to the path's anchor. `move`
starts a subpath, `line` draws a line, `quadratic` takes control point `cx cy`
and endpoint `x y`, `cubic` takes two control points and an endpoint, and
`close` closes the current subpath. `curve` is a cubic alias. Path fills use
the canvas nonzero rule; fill, stroke, opacity, and transforms reuse shape
behavior. A program may contain at most 1,000 path segments.

```linefx
canvas 640 640
path ribbon at center fill coral stroke ivory 3
  move 0 0
  curve 20 -40 80 40 120 0
  line 100 60
  close
end
```

For `animate`, the optional name is omitted when the word after `animate` is a
property and is followed by `to`.
Numbers may use decimals and scientific notation. Strings are double-quoted
and support `\"`, `\\`, `\n`, and `\t` escapes. Names are case-sensitive.
Binary math operators are `+ - * / %`; comparisons are `== != < <= > >=`;
booleans use `and`, `or`, `not`. A time literal such as `2s` evaluates to
2000 milliseconds; `ms` is also supported. Angles are degrees and canvas
coordinates are pixels. `center`, `left`, `right`, `top`, and `bottom` are
position anchors; an omitted coordinate is centered.
In an unparenthesized coordinate pair, an attached minus starts a negative
second coordinate (`10 -20`); put spaces around subtraction (`10 - 2`) or use
parentheses when a coordinate expression would otherwise be ambiguous.

All shape positions anchor the shape center. Text is centered horizontally
and vertically on its position; v1 has no text-alignment style. Keep a text
line's full width inside the canvas or opt it into a named layout with `in
name` before `at`. For example:

```linefx
canvas preset story
layout safe at 64 96 width 952 height 1728
text headline "CREATE BEYOND" in safe at center size 72 color ivory
```

Hex colors can be bare (`#f08`) or quoted (`"#ff0088"`); quoted values must be
valid three- or six-digit hex colors. Shapes are drawn in declaration order.
Circle size is its diameter; rectangle
width and height and polygon points are in pixels. Polygon points are offsets
from its `at` position. A style's default fill is `coral`, its default stroke
is none, and opacity defaults to 1. Named shapes can be moved, rotated, scaled,
or animated through `x`, `y`, `size`, `width`, `height`, `opacity`, `rotation`,
and `scale`. An animation without a name targets the most recently created
shape. If a named shape declaration executes repeatedly in a loop or function,
each execution creates another instance; transforms and named animations
target every instance with that name. Animation duration/delay use milliseconds
(or time literals). A frame-duration literal such as `24 frames` converts to
`24 * 1000 / configured frame rate` milliseconds. The default frame rate is
60 fps. `frame rate` is a top-level statement after `canvas` and before
statements that use time values. Read-only `time` is elapsed milliseconds and
read-only `frame` is the integer frame index at the requested render time.

A component definition declares a reusable group with named parameters:
`component badge(label, tint) ... end`. `place badge(120, coral) as hero at
320 320` creates a placement. Component body coordinates are relative to the
placement origin; `center` is the placement origin. Parameters are ordinary
LineFX values. Each placement has a unique identity, and a transform or
animation can target that identity (`move hero by ...`, `rotate hero by ...`,
`scale hero by ...`, or `animate hero ...`). Component body shape names are
local and are prefixed per placement, so two placements can use the same local
shape name without sharing target identity.

## Video timelines

Projects may add one positive `duration`, ordered `scene` blocks, and local
video `clip` statements inside scenes. Clip trims use source-media times;
clips play sequentially and fill the canvas with a centered aspect-preserving
cover crop. Clip audio is included by default; optional `volume` sets its
linear gain from 0 to 1, and `mute` disables it. Short scenes trim the clip
sequence; unused scene time holds the last frame. A `transition` fades adjacent scenes by
overlapping them. The output duration must contain the complete scene
timeline; extra time holds the final frame.
A `background` inside a scene is scoped to that scene and follows its fades;
transparent video compositing omits scene backgrounds so the source clip
remains visible beneath the scene's artwork.

Top-level `audio` tracks use a timeline start, a linear volume from 0 to 1,
and an optional source trim. WAV, MP3, M4A, AAC, OGG, FLAC, and MP4 files are
accepted as audio sources. All tracks mix additively. Timed text remains ordinary text: `from` and `to` are absolute
composition times, must be static time values, and the end must be later than
the start. Video and audio sources must be local project-root-relative files.
The CLI checks real paths remain inside the project root and reports missing
files; standalone HTML and SVG cannot package source video/audio. PNG
snapshots include a source-video frame when Chrome and FFmpeg are available.
Use `linefx export --format webm|mp4` for a full edit. WebM/MP4 export needs
Chrome/Chromium/Edge and FFmpeg; WebM audio uses Opus and MP4 audio uses AAC.

```linefx
canvas preset landscape
frame rate 30
duration 5s

scene opening for 3s
  clip shot from "media/shot.mp4" trim 1s to 4s volume 0.5
  text caption "A clear first line." at bottom center size 32 color ivory from 500ms to 2500ms
end

scene endcard for 2s
  text endTitle "LINEFX" at center size 72 color ivory weight 700
end

audio score from "media/score.wav" at 0s volume 0.3 trim 1s to 4s
transition opening to endcard fade over 500ms
```

The sample requires local files at `media/shot.mp4` and `media/score.wav`;
it can be parsed and checked without them, but exporting needs them.
Clip audio is enabled by default; append `mute` to a clip statement to silence
that source.

An explicit export list makes names available to relative `.lfx` imports:

```linefx
export { palette, drawMark }
```

`import { palette, drawMark } from "./brand.lfx"` imports only those
explicitly exported names. Imports are relative to the importing file and
must end in `.lfx`. Legacy `.motif` files and imports remain readable and
produce the non-fatal `LINEFX-W001` deprecation warning; use `.lfx` for new
files. A project source loader resolves files; the CLI resolves
relative files beneath the current project root, while browsers receive an
explicit virtual-file map. Remote URLs, root escapes, duplicate exports,
missing exports, and import cycles are diagnostics. Standalone HTML embeds
the resolved dependency graph. Imports do not execute arbitrary JavaScript or
perform network requests.

`random()` returns a seeded number in [0, 1); `random(min, max)` returns a
number in [min, max). `noise(x)` and `noise(x, y)` return stable values in
[0, 1]. `for` includes its end value when reached by its step. `sequence`
starts each animation after the preceding one; `parallel` starts them together.
An unbounded `loop forever` has a one-second cycle when it contains no
animations. Drawing loops and recursive calls have a runtime instruction
budget and cannot block the browser indefinitely.

## Standard library

Pure numeric built-ins are `abs(value)`, `min(a, b)`, `max(a, b)`,
`clamp(value, minimum, maximum)`, `floor(value)`, `ceil(value)`,
`round(value)`, `sqrt(value)`, `sin(degrees)`, `cos(degrees)`, and
`lerp(a, b, t)`. Trigonometric inputs are degrees. `sqrt` requires a
non-negative finite value. `clamp` requires `minimum <= maximum`. `lerp`
uses `t` from 0 to 1. All numeric inputs are finite.

Pure color built-ins are `rgb(r, g, b)`, `hsl(h, s, l)`, `mix(a, b, t)`,
`lighten(color, amount)`, and `darken(color, amount)`. RGB channels range
from 0 to 255. HSL hue ranges from 0 to 360, saturation and lightness from
0 to 100. `mix` `t`, `lighten` amount, and `darken` amount range from 0 to
1. Color inputs may be standard CSS names, 3/4/6/8-digit hex values, or
results of color constructors/helpers. `mix` interpolates encoded sRGB
channels directly. `lighten` and `darken` adjust HSL lightness by percentage
points (`0.1` adds or subtracts 10 points). Outputs are canonical lower-case
CSS hex colors, with an 8-digit alpha hex when alpha is not opaque.

Variables hold numbers, strings, or booleans and are dynamically typed. A
variable declared with `let` belongs to its current block and is visible in
nested blocks, but not after that block ends. `set` updates the nearest
enclosing declaration. Functions are hoisted program-wide, including
declarations inside blocks; each function sees its parameters and its own
locals, not caller or outer variables. Function return values may have any of
the three value types.

Arithmetic other than `+`, as well as coordinates, sizes, animation values,
loop bounds, and other numeric inputs, requires numbers; LineFX does not
coerce strings or booleans into numbers. `+` adds two numbers or concatenates
if either operand is a string. Equality compares both type and value.
Ordering compares two numbers numerically or two strings lexically; mixing
types is a runtime type error. Conditions and `and`, `or`, and `not` use
truthiness: `false`, `0`, and the empty string are false; other values are
true. Division and modulo by zero are runtime errors. Runtime errors include
the source line and column and a suggested correction.

## Example programs

Every example is also available as a `.lfx` file in [`examples/`](examples/).

### 1. Coral orbit

```linefx
canvas 640 640
background midnightblue
circle sun at center size 180 color coral
circle moon at 440 320 size 52 color ivory
animate moon x to 200 over 2s easing ease in out
```

### 2. Stacked rectangles

```linefx
canvas 640 640
background "#f3eee4"
rect card at center width 280 height 360 color ivory stroke "#253247" 3
rect inset at 320 320 width 190 height 250 color coral opacity 0.8
```

### 3. Crossing lines

```linefx
canvas 640 640
background "#101820"
line slash from 120 160 to 520 480 stroke coral 8
line backslash from 520 160 to 120 480 stroke ivory 3
```

### 4. Polygon flower

```linefx
canvas 640 640
background midnightblue
polygon petal at 320 320 points 0 -140, 50 -30, 140 0, 50 30, 0 140, -50 30, -140 0, -50 -30 color coral
```

### 5. Centered title

```linefx
canvas 640 640
background "#16232b"
text title "LINEFX" at center size 64 color ivory
```

### 6. Repeated dots

```linefx
canvas 640 640
background "#f3eee4"
let x be 100
repeat 6 times
  circle dot at x 320 size 28 color coral
  set x to x + 80
end
```

### 7. A numbered grid

```linefx
canvas 640 640
background "#101820"
for row from 0 to 3
  for column from 0 to 3
    circle cell at 100 + column * 120 100 + row * 120 size 24 color ivory
  end
end
```

### 8. Conditional color

```linefx
canvas 640 640
let temperature be 0.7
if temperature > 0.5
  background coral
else
  background midnightblue
end
circle sun at center size 160 color ivory
```

### 9. A reusable function

```linefx
canvas 640 640
function doubled(value)
  return value * 2
end
let diameter be doubled(60)
circle button at center size diameter color coral
```

### 10. Seeded variation

```linefx
canvas 640 640
seed 42
background "#101820"
for index from 0 to 11
  circle grain at random(40, 600) random(40, 600) size random(8, 24) color coral opacity noise(index)
end
```

### 11. A palette list

```linefx
canvas 640 640
let palette be [coral, ivory, gold]
set palette at 1 to midnightblue
add coral to palette
for index from 0 to 3
  circle dot at 120 + index * 120 320 size 50 color palette at index % 4
end
```

### 12. A reusable card record

```linefx
canvas 640 640
let card be { title: "LINEFX", tint: coral, sizes: [80, 120] }
let title be card.title
set card.tint to gold
set card.sizes to [99, 120]
circle badge at center size card.sizes at 0 color card.tint
text label "LINEFX" at 320 430 size 28 color ivory
```

### 13. Reusable components

```linefx
canvas 640 640
component badge(label, tint)
  circle back at center size label color tint
end
place badge(120, coral) as hero at 320 320
place badge(80, gold) as second at 120 120
move hero by 10 20
rotate second by 15
```

### 14. Time and frames

```linefx
canvas 640 640
frame rate 60
circle moon at 320 320 size 40 color ivory
animate moon x to 200 + time / 100 + frame over 24 frames
```

`time` is elapsed milliseconds and `frame` is the integer frame index at the
requested render time. Both are read-only. `24 frames` uses the configured
frame rate; omission defaults to 60 fps.

### 15. Mouse and keyboard input

```linefx
canvas 640 640
circle cursor at mouse x mouse y size 24 color coral
if key "Space" is down
  background midnightblue
end
```

`mouse x` and `mouse y` read pointer coordinates in canvas pixels. `key
"Space" is down` is true while the browser reports that key code. The browser
adapter listens only while the preview is active. Core rendering accepts an
explicit input snapshot; Node and standalone rendering use a neutral snapshot
(mouse at 0/0, no keys down) unless a caller supplies one. A program cannot
register listeners or read arbitrary window state.

### 16. Named gradients

```linefx
canvas 640 640
gradient sunset linear from 0 0 to 1 1 stop 0 coral stop 1 gold end
gradient glow radial at 0.5 0.5 radius 0.5 stop 0 ivory stop 1 coral end
circle sun at center size 240 fill sunset
rect glowBox at 100 100 width 100 height 50 stroke glow 2
```

Linear gradients use `from x y to x y`. Radial gradients use
`radial at cx cy radius r`. Coordinates and radius are normalized local
values from 0 to 1. A local coordinate 0 maps to the shape bounds' start,
1 maps to its end, and a radial radius is relative to the smaller shape
dimension. Coordinates are local to each shape, so a named gradient can be
reused on different-sized shapes. Stops are added in ascending offset order;
source stop order does not affect rendering. Offsets must be finite values
from 0 to 1. Invalid offsets and stop colors produce diagnostics.

### 17. Local raster images

```linefx
canvas 640 640
background "#101820"
image poster "assets/poster.webp" at center width 480 height 640
```

The quoted asset path is relative to the project root. PNG, JPEG, and WebP
are accepted. Each file is limited to 10 MiB and the total image asset set is
limited to 25 MiB. The editor supplies local files through an asset map; the
CLI resolves relative files beneath the project root; standalone HTML embeds
validated data URLs. Remote URLs, paths escaping the project root, SVG, and
unsupported formats are rejected. The requested width and height are bounds;
the raster aspect ratio is preserved while fitting inside them.

### 18. Poster layout and font weight

```linefx
canvas preset square
background "#101820"
layout safe at 88 88 width 904 height 904
text title "MAKE IT MOVE" in safe at center size 76 color ivory font "sans" weight 700
text note "A study in shape, color, and time." in safe at 452 850 size 25 color "#c5d0d0"
```

Canvas presets are fixed pixels: `square` is 1080×1080, `portrait` is
1080×1350, `story` is 1080×1920, and `landscape` is 1920×1080. A layout
declares a named, non-rendering coordinate region with a positive width and
height. Shapes opt in with `in name`; numeric positions and edge/center
anchors are relative to the region's top-left and size, while shape dimensions
remain canvas pixels. Layouts are top-level and must appear before shapes.

Text optionally accepts `font "family"` and `weight number` style clauses.
Weight defaults to 400 and must be a static number from 100 to 900 in
increments of 100. Built-in `sans`, `serif`, and `mono` families need no
registration. To use a custom local font, declare its family and weight before
referencing it:

```linefx
canvas 640 640
font "Brand Sans" weight 400 from "fonts/brand-regular.woff2"
font "Brand Sans" weight 700 from "fonts/brand-bold.woff2"
text heading "A clear headline" at center size 48 font "Brand Sans" weight 700
```

Only local WOFF2, TTF, and OTF files are supported; each file and the total
font set have the same limits as raster assets. Font data is validated and
embedded in standalone HTML and SVG outputs. The browser playground accepts
local font files through **Load assets**.

### 19. Animated poster

```linefx
canvas preset story
background "#101820"
layout safe at 72 112 width 936 height 1696
circle halo in safe at center size 600 color "#203640" opacity 0.7
polygon diamond in safe at center points 0 -86, 62 0, 0 86, -62 0 color coral
text title "A LITTLE MORE" in safe at 468 1510 size 66 color ivory font "sans" weight 700
animate diamond rotation to 360 over 12s easing linear
loop forever
  animate halo opacity to 0.3 over 4s easing ease in out
  animate halo opacity to 0.8 over 4s easing ease in out
end
```

The source is also available as [`examples/32-animated-poster.lfx`](examples/32-animated-poster.lfx).
`linefx export file.lfx --format webm --duration 12s` creates an opaque clip;
`--duration` is required when the program contains `loop forever`.

### 20. Transparent video element

```linefx
canvas preset landscape
layout lowerThird at 96 760 width 1500 height 220
rect plate in lowerThird at left width 1100 height 150 color "#101820" opacity 0.82
text speaker "SPEAKER NAME" in lowerThird at 110 74 size 42 color ivory font "sans" weight 700
animate speaker opacity to 0 over 500ms delay 4s easing ease in
```

Do not add a `background` statement when the canvas itself should be
transparent. Export alpha-preserving output with
`linefx export lower-third.lfx --format webm --transparent` or use
`--format png --transparent` for a still. WebM alpha requires ffmpeg with
`libvpx-vp9`; MP4 has no alpha support. An explicit language `background`
remains opaque even when the page backing is transparent. The example project
is [`examples/33-transparent-overlay.lfx`](examples/33-transparent-overlay.lfx).
