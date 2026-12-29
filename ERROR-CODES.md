# Diagnostic codes

Codes are stable identifiers for tooling. The wording and suggested fix may be
clarified without changing a code. Existing codes will not be reassigned or
removed during the 1.x line; new codes may be added in compatible releases.

| Code | Stage | Meaning |
| --- | --- | --- |
| `MOTIF-L001` | Lexer | Number is outside the supported finite range. |
| `MOTIF-L002` | Lexer | Unknown number suffix. |
| `MOTIF-L003` | Lexer | Invalid or incomplete hexadecimal color. |
| `MOTIF-L004` | Lexer | Unsupported string escape. |
| `MOTIF-L005` | Lexer | String is missing its closing quote. |
| `MOTIF-L006` | Lexer | Unsupported `!` operator; use `not`. |
| `MOTIF-L007` | Lexer | Unexpected source character. |
| `MOTIF-P001` | Parser | Source does not match the Motif grammar. |
| `MOTIF-S001` | Semantic | Function name is declared more than once. |
| `MOTIF-S002` | Semantic | Shape name is declared more than once. |
| `MOTIF-S003` | Semantic | Group name conflicts with an existing shape or group. |
| `MOTIF-S004` | Semantic | Program does not declare a canvas. |
| `MOTIF-S005` | Semantic | Program declares more than one canvas. |
| `MOTIF-S006` | Semantic | Canvas declaration is not the first statement. |
| `MOTIF-S007` | Semantic | Quoted color is not a valid 3- or 6-digit hex value. |
| `MOTIF-S008` | Semantic | Color name is not recognized. |
| `MOTIF-S009` | Semantic | Variable is not declared in the current scope. |
| `MOTIF-S010` | Semantic | Function is not declared. |
| `MOTIF-S011` | Semantic | Built-in function has the wrong number of arguments. |
| `MOTIF-S012` | Semantic | User function call has the wrong number of arguments. |
| `MOTIF-S013` | Semantic | Variable is declared more than once in a block. |
| `MOTIF-S014` | Semantic | Assignment targets an undeclared variable. |
| `MOTIF-S015` | Semantic | Transform or animation targets an unknown shape or group. |
| `MOTIF-S016` | Semantic | Value is outside its supported range. |
| `MOTIF-S017` | Semantic | Function parameter is declared more than once. |
| `MOTIF-S018` | Semantic | `return` is used outside a function. |
| `MOTIF-S019` | Semantic | Component name is declared more than once. |
| `MOTIF-S020` | Semantic | Placement identity is declared more than once. |
| `MOTIF-S021` | Semantic | Component body defines or places another component. |
| `MOTIF-S022` | Semantic | Component is not declared. |
| `MOTIF-S023` | Semantic | Component placement has the wrong number of arguments. |
| `MOTIF-S024` | Semantic | A module export name is declared more than once. |
| `MOTIF-S025` | Semantic | Module imports form a cycle. |
| `MOTIF-S026` | Semantic | Imported name is not exported or export is undeclared. |
| `MOTIF-S027` | Semantic | Remote module URL is not supported. |
| `MOTIF-S028` | Semantic | Module path escapes the project root or isn't relative `.motif`. |
| `MOTIF-S029` | Semantic | A referenced module file could not be loaded. |
| `MOTIF-S030` | Semantic | Frame rate is out of order or a time value precedes it. |
| `MOTIF-S031` | Semantic | A program declares more than one frame rate. |
| `MOTIF-S032` | Semantic | Frame rate is not a positive finite numeric literal. |
| `MOTIF-S033` | Semantic | A read-only time or frame name is declared or assigned. |
| `MOTIF-S034` | Semantic | Gradient name is declared more than once. |
| `MOTIF-S035` | Semantic | Gradient name is not declared. |
| `MOTIF-S036` | Semantic | Gradient stop offset is invalid. |
| `MOTIF-S037` | Semantic | Gradient stop color is invalid. |
| `MOTIF-S038` | Semantic | Gradient coordinate is invalid. |
| `MOTIF-S039` | Semantic | Remote image URL is not supported. |
| `MOTIF-S040` | Semantic | Image path escapes the project root. |
| `MOTIF-S041` | Semantic | Image asset is SVG or unsupported. |
| `MOTIF-S042` | Semantic | A single image asset exceeds 10 MiB. |
| `MOTIF-S043` | Semantic | Project image assets exceed 25 MiB. |
| `MOTIF-S044` | Semantic | Referenced image asset is missing. |
| `MOTIF-R001` | Runtime | Program exceeded its per-frame instruction budget. |
| `MOTIF-R002` | Runtime | Numeric operation received a non-number value. |
| `MOTIF-R003` | Runtime | Numeric operation produced or received a non-finite value. |
| `MOTIF-R004` | Runtime | Division or modulo used a zero divisor. |
| `MOTIF-R005` | Runtime | Function call exceeded the recursion limit. |
| `MOTIF-R006` | Runtime | Renderer received a program without a canvas. |
| `MOTIF-R007` | Runtime | Canvas dimensions are outside the supported range. |
| `MOTIF-R008` | Runtime | A 2D canvas context could not be created. |
| `MOTIF-R009` | Runtime | Animation target does not exist when the animation runs. |
| `MOTIF-R010` | Runtime | Animation property or runtime operation is invalid. |
| `MOTIF-R011` | Runtime | Loop exceeds the configured iteration limit. |
| `MOTIF-R012` | Runtime | Value used as a list is not a list. |
| `MOTIF-R013` | Runtime | List index is not an integer or is out of range. |
| `MOTIF-R014` | Runtime | List or nested data exceeds the 10,000-value budget. |
| `MOTIF-R015` | Runtime | Record field does not exist. |
| `MOTIF-R016` | Runtime | Value used as a record is not a record. |
| `MOTIF-R017` | Runtime | Gradient stop offset is invalid. |
| `MOTIF-R018` | Runtime | Gradient stop color is invalid. |
| `MOTIF-R019` | Runtime | Gradient coordinate is invalid. |
| `MOTIF-R020` | Runtime | Referenced image asset is missing from the runtime asset map. |
| `MOTIF-R021` | Runtime | Standard-library numeric value is outside its documented range. |
| `MOTIF-R022` | Runtime | Standard-library color value is invalid. |
