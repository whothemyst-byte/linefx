# Diagnostic codes

Codes are stable identifiers for tooling. The wording and suggested fix may be
clarified without changing a code. Existing codes will not be reassigned or
removed during the 1.x line; new codes may be added in compatible releases.
LineFX emits the canonical `LINEFX-*` identifiers. The matching historical
`MOTIF-L`, `MOTIF-P`, `MOTIF-S`, and `MOTIF-R` identifiers are still recognized
by the compatibility helper.

| Code | Stage | Meaning |
| --- | --- | --- |
| `LINEFX-L001` | Lexer | Number is outside the supported finite range. |
| `LINEFX-L002` | Lexer | Unknown number suffix. |
| `LINEFX-L003` | Lexer | Invalid or incomplete hexadecimal color. |
| `LINEFX-L004` | Lexer | Unsupported string escape. |
| `LINEFX-L005` | Lexer | String is missing its closing quote. |
| `LINEFX-L006` | Lexer | Unsupported `!` operator; use `not`. |
| `LINEFX-L007` | Lexer | Unexpected source character. |
| `LINEFX-P001` | Parser | Source does not match the LineFX grammar. |
| `LINEFX-S001` | Semantic | Function name is declared more than once. |
| `LINEFX-S002` | Semantic | Shape name is declared more than once. |
| `LINEFX-S003` | Semantic | Group name conflicts with an existing shape or group. |
| `LINEFX-S004` | Semantic | Program does not declare a canvas. |
| `LINEFX-S005` | Semantic | Program declares more than one canvas. |
| `LINEFX-S006` | Semantic | Canvas declaration is not the first statement. |
| `LINEFX-S007` | Semantic | Quoted color is not a valid 3- or 6-digit hex value. |
| `LINEFX-S008` | Semantic | Color name is not recognized. |
| `LINEFX-S009` | Semantic | Variable is not declared in the current scope. |
| `LINEFX-S010` | Semantic | Function is not declared. |
| `LINEFX-S011` | Semantic | Built-in function has the wrong number of arguments. |
| `LINEFX-S012` | Semantic | User function call has the wrong number of arguments. |
| `LINEFX-S013` | Semantic | Variable is declared more than once in a block. |
| `LINEFX-S014` | Semantic | Assignment targets an undeclared variable. |
| `LINEFX-S015` | Semantic | Transform or animation targets an unknown shape or group. |
| `LINEFX-S016` | Semantic | Value is outside its supported range. |
| `LINEFX-S017` | Semantic | Function parameter is declared more than once. |
| `LINEFX-S018` | Semantic | `return` is used outside a function. |
| `LINEFX-S019` | Semantic | Component name is declared more than once. |
| `LINEFX-S020` | Semantic | Placement identity is declared more than once. |
| `LINEFX-S021` | Semantic | Component body defines or places another component. |
| `LINEFX-S022` | Semantic | Component is not declared. |
| `LINEFX-S023` | Semantic | Component placement has the wrong number of arguments. |
| `LINEFX-S024` | Semantic | A module export name is declared more than once. |
| `LINEFX-S025` | Semantic | Module imports form a cycle. |
| `LINEFX-S026` | Semantic | Imported name is not exported or export is undeclared. |
| `LINEFX-S027` | Semantic | Remote module URL is not supported. |
| `LINEFX-S028` | Semantic | Module path escapes the project root or isn't relative `.lfx`. |
| `LINEFX-S029` | Semantic | A referenced module file could not be loaded. |
| `LINEFX-S030` | Semantic | Frame rate is out of order or a time value precedes it. |
| `LINEFX-S031` | Semantic | A program declares more than one frame rate. |
| `LINEFX-S032` | Semantic | Frame rate is not a positive finite numeric literal. |
| `LINEFX-S033` | Semantic | A read-only time or frame name is declared or assigned. |
| `LINEFX-S034` | Semantic | Gradient name is declared more than once. |
| `LINEFX-S035` | Semantic | Gradient name is not declared. |
| `LINEFX-S036` | Semantic | Gradient stop offset is invalid. |
| `LINEFX-S037` | Semantic | Gradient stop color is invalid. |
| `LINEFX-S038` | Semantic | Gradient coordinate is invalid. |
| `LINEFX-S039` | Semantic | Remote image or font URL is not supported. |
| `LINEFX-S040` | Semantic | Image or font path escapes the project root. |
| `LINEFX-S041` | Semantic | Image asset is SVG or unsupported. |
| `LINEFX-S042` | Semantic | A single image or font asset exceeds 10 MiB. |
| `LINEFX-S043` | Semantic | Project image and font assets exceed 25 MiB. |
| `LINEFX-S044` | Semantic | Referenced image asset is missing. |
| `LINEFX-S045` | Semantic | Layout name is declared more than once. |
| `LINEFX-S046` | Semantic | Referenced layout is not declared. |
| `LINEFX-S047` | Semantic | Layout is declared after shapes or outside the top level. |
| `LINEFX-S048` | Semantic | Font weight is not a static 100–900 multiple of 100. |
| `LINEFX-S049` | Semantic | Font family and weight are registered more than once. |
| `LINEFX-S050` | Semantic | Text references an unregistered family and weight. |
| `LINEFX-S051` | Semantic | Font extension or validated file signature is unsupported. |
| `LINEFX-S052` | Semantic | Referenced local font asset is missing. |
| `LINEFX-S053` | Semantic | Font declaration is invalid, outside the top level, or after artwork. |
| `LINEFX-R001` | Runtime | Program exceeded its per-frame instruction budget. |
| `LINEFX-R002` | Runtime | Numeric operation received a non-number value. |
| `LINEFX-R003` | Runtime | Numeric operation produced or received a non-finite value. |
| `LINEFX-R004` | Runtime | Division or modulo used a zero divisor. |
| `LINEFX-R005` | Runtime | Function call exceeded the recursion limit. |
| `LINEFX-R006` | Runtime | Renderer received a program without a canvas. |
| `LINEFX-R007` | Runtime | Canvas dimensions are outside the supported range. |
| `LINEFX-R008` | Runtime | A 2D canvas context could not be created. |
| `LINEFX-R009` | Runtime | Animation target does not exist when the animation runs. |
| `LINEFX-R010` | Runtime | Animation property or runtime operation is invalid. |
| `LINEFX-R011` | Runtime | Loop exceeds the configured iteration limit. |
| `LINEFX-R012` | Runtime | Value used as a list is not a list. |
| `LINEFX-R013` | Runtime | List index is not an integer or is out of range. |
| `LINEFX-R014` | Runtime | List or nested data exceeds the 10,000-value budget. |
| `LINEFX-R015` | Runtime | Record field does not exist. |
| `LINEFX-R016` | Runtime | Value used as a record is not a record. |
| `LINEFX-R017` | Runtime | Gradient stop offset is invalid. |
| `LINEFX-R018` | Runtime | Gradient stop color is invalid. |
| `LINEFX-R019` | Runtime | Gradient coordinate is invalid. |
| `LINEFX-R020` | Runtime | Referenced image asset is missing from the runtime asset map. |
| `LINEFX-R021` | Runtime | Standard-library numeric value is outside its documented range. |
| `LINEFX-R022` | Runtime | Standard-library color value is invalid. |
| `LINEFX-R023` | Runtime | Evaluated layout width or height is not positive. |
| `LINEFX-W001` | Warning | A `.motif` source file or import uses the deprecated extension; rename it to `.lfx`. |
| `LINEFX-W002` | Lint warning | Text contrast against a solid canvas background is below the WCAG text threshold. |
| `LINEFX-W003` | Lint warning | Estimated text bounds overlap another text block. |
| `LINEFX-W004` | Lint warning | Estimated text bounds extend beyond the canvas. |
| `LINEFX-W005` | Lint warning | No animation or time-based expression was found; output is static. |
| `LINEFX-W006` | Lint warning | A referenced video/audio file is missing or resolves outside the project root. |
| `LINEFX-T001` | CLI | The requested source file could not be read or is outside the project root. |
