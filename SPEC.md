# Motif language v1

Motif is a small, line-oriented language for drawing reproducible 2D motion
graphics. A `.motif` file is a program; running it creates a canvas scene.
Keywords are case-insensitive, names are case-sensitive, and each statement
starts on a new line. Indentation is optional. `//` begins a comment.

## Grammar

The grammar below uses `newline` as a statement separator. Blocks end with
`end`; an `if` may have one `else` before its `end`.

```ebnf
program       = { statement, newline } ;
block         = newline, { statement, newline } ;
statement     = canvas | background | seed | let | set | shape | transform
              | animate | sequence | parallel | loop | group | if
              | repeat | for | function | call | return ;
canvas        = "canvas", expression, expression ;
background    = "background", color ;
seed          = "seed", expression ;
let           = "let", name, "be", expression ;
set           = "set", name, "to", expression ;
shape         = circle | rect | line | polygon | text ;
circle        = "circle", [name], "at", position, "size", expression, style ;
rect          = "rect", [name], "at", position, "width", expression,
                "height", expression, style ;
line          = "line", [name], "from", position, "to", position, style ;
polygon       = "polygon", [name], "at", position, "points",
                point, {",", point}, style ;
text          = "text", [name], string, "at", position, "size", expression,
                style ;
style         = { "color" | "fill", color | "stroke", color,
                  "width", expression | "opacity", expression } ;
position      = "center" | ("left" | "right"), ["top" | "bottom"]
              | ("top" | "bottom"), ["left" | "right"]
              | expression, expression ;
transform     = ("move", name, "by", expression, expression)
              | ("rotate", name, "by", expression)
              | ("scale", name, "by", expression) ;
animate       = "animate", name, property, "to", expression, "over",
                expression, ["delay", expression],
                ["easing", easing] ;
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
color         = name | "#" hex-digit, hex-digit, hex-digit,
                [hex-digit, hex-digit, hex-digit] ;
point         = expression, expression ;
expression    = number | string | name | call-expression | position-value
              | "true" | "false" | "(", expression, ")"
              | unary, expression
              | expression, binary, expression ;
```

Binary math operators are `+ - * / %`; comparisons are `== != < <= > >=`;
booleans use `and`, `or`, `not`. A time literal such as `2s` evaluates to
2000 milliseconds; `ms` is also supported. Angles are degrees and canvas
coordinates are pixels. `center`, `left`, `right`, `top`, and `bottom` are
position anchors; an omitted coordinate is centered.
In an unparenthesized coordinate pair, an attached minus starts a negative
second coordinate (`10 -20`); put spaces around subtraction (`10 - 2`) or use
parentheses when a coordinate expression would otherwise be ambiguous.

Shapes are drawn in declaration order. Circle size is its diameter; rectangle
width and height and polygon points are in pixels. Polygon points are offsets
from its `at` position. A style's default fill is `coral`, its default stroke
is none, and opacity defaults to 1. Named shapes can be moved, rotated, scaled,
or animated through `x`, `y`, `size`, `width`, `height`, `opacity`, `rotation`,
and `scale`. Animation duration/delay use milliseconds (or time literals).

`random()` returns a seeded number in [0, 1); `random(min, max)` returns a
number in [min, max). `noise(x)` and `noise(x, y)` return stable values in
[0, 1]. `for` includes its end value when reached by its step. `sequence`
starts each animation after the preceding one; `parallel` starts them together.
An unbounded `loop forever` has a one-second cycle when it contains no
animations. Drawing loops and recursive calls have a runtime instruction
budget and cannot block the browser indefinitely.

## Example programs

Every example is also available as a `.motif` file in [`examples/`](examples/).

### 1. Coral orbit

```motif
canvas 640 640
background midnightblue
circle sun at center size 180 color coral
circle moon at 440 320 size 52 color ivory
animate moon x to 200 over 2s easing ease in out
```

### 2. Stacked rectangles

```motif
canvas 640 640
background "#f3eee4"
rect card at center width 280 height 360 color ivory stroke "#253247" width 3
rect inset at 320 320 width 190 height 250 color coral opacity 0.8
```

### 3. Crossing lines

```motif
canvas 640 640
background "#101820"
line slash from 120 160 to 520 480 stroke coral width 8
line backslash from 520 160 to 120 480 stroke ivory width 3
```

### 4. Polygon flower

```motif
canvas 640 640
background midnightblue
polygon petal at 320 320 points 0 -140, 50 -30, 140 0, 50 30, 0 140, -50 30, -140 0, -50 -30 color coral
```

### 5. Centered title

```motif
canvas 640 640
background "#16232b"
text title "MOTIF" at center size 64 color ivory
```

### 6. Repeated dots

```motif
canvas 640 640
background "#f3eee4"
let x be 100
repeat 6 times
  circle dot at x 320 size 28 color coral
  set x to x + 80
end
```

### 7. A numbered grid

```motif
canvas 640 640
background "#101820"
for row from 0 to 3
  for column from 0 to 3
    circle cell at 100 100 size 24 color ivory
    move cell by column * 120 row * 120
  end
end
```

### 8. Conditional color

```motif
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

```motif
canvas 640 640
function doubled(value)
  return value * 2
end
let diameter be doubled(60)
circle button at center size diameter color coral
```

### 10. Seeded variation

```motif
canvas 640 640
seed 42
background "#101820"
for index from 0 to 11
  circle grain at random(40, 600) random(40, 600) size random(8, 24) color coral opacity noise(index)
end
```
