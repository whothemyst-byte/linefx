# LineFX language gaps

## Typography

The Phase 4 typography gap is closed: text supports numeric weights from 100
through 900 in increments of 100, and custom local WOFF2, TTF, and OTF fonts.
Text alignment remains a v1 gap: text is always centered around its position
and there is no left/right alignment style. Use centered coordinates and named
layouts to keep the full line within the canvas.

## Video timeline boundaries

Phase 5 supports local video clips, trims, ordered scenes, adjacent-scene fades,
linear-gain audio tracks, and time-bounded text captions. Full source-media
composition and export are CLI workflows; the browser playground and standalone
HTML render the visual layer but do not load or play source video/audio.

Deliberate v1 limits: clip audio is muted; transitions are fades only; there
are no per-track effects, audio automation, or non-linear editing controls.
These limits keep timeline output deterministic and make mixing explicit.
