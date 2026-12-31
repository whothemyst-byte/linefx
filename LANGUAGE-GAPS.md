# LineFX language gaps

## Text font weight

LineFX v1 text supports quoted text, position, size, color, stroke, and
opacity. It does not currently support a font-weight or bold/normal style.

The Antigravity poster uses a larger title size (`108`) for a stronger visual
presence, but actual bold text is not available. The Stage 2 proposal in
[`VISION.md`](VISION.md) adds one numeric `weight` clause (default 400) and
local custom font files, without changing existing text syntax. This remains
proposed and is not accepted grammar until reviewed and implemented.
