# Motif v1 Phase 0 audit

This audit records the verified v1 mismatches found during Phase 0. The fixes
below are implemented on `motif/phase-0-audit`; the remaining findings are
documented risks and are not silently treated as fixed.

## Fixed in Phase 0

- Color syntax now agrees between the grammar and parser: colors accept named
  identifiers and bare or quoted 3-/6-digit hex values. Arbitrary quoted
  strings are rejected as colors.
- `animate property to value ...` is supported and targets the most recently
  created shape. Missing prior targets produce a runtime error.
- Repeated execution of one named shape declaration creates distinct
  instances; named transforms and animations target all of them.
- Stroke width uses `stroke color [width-expression]`, removing the extra
  `width` keyword that conflicted with rectangle width syntax.
- Runtime variable scopes now match semantic checks. Blocks are lexical,
  `set` updates an enclosing binding, and functions use isolated local scopes.
- Functions are hoisted across the whole program, including nested blocks,
  matching semantic name resolution.
- The language reference now defines dynamic value types, numeric type errors,
  truthiness, strict equality, comparisons, and division/modulo-by-zero errors.
- The outdated numbered-grid example in the specification now matches the
  working example file, and `graphify-out/` is ignored by Git.

## Remaining verified findings

- Group rotation and scaling apply around each member shape's own center rather
  than a shared group pivot. This is visually different from conventional
  group transforms and remains unspecified for v1.
- The instruction budget bounds shape creation, but there is no separate,
  lower shape-count or memory budget. A program can allocate many thousands
  of shapes within one render and make the next frame expensive.
- Group-pivot behavior and the practical maximum shape count need explicit
  design decisions before they can be reliably fixed without changing v1
  rendering or resource-limit behavior.
