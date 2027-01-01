# Phase 6 fresh-agent acceptance test

## Setup and outcome

The test ran against the packaged LineFX CLI in a separate project with only
its generated `AGENTS.md`, generated skill, `linefx docs`, and provided local
assets available as instructions. The agent completed five separate programs:

| Task | Program | Output |
| --- | --- | --- |
| Night Orchard concert poster | `night-orchard.lfx` | `night-orchard.png` |
| Nimbus Studio story launch | `nimbus-launch.lfx` | `nimbus-launch.png` |
| Reproducible orbit animation | `orbit-loop.lfx` | `orbit-loop.png` |
| Transparent lower third | `lower-third.lfx` | `lower-third.png`, `lower-third.webm` |
| Two-scene promo edit | `promo-edit.lfx` | `promo-edit.png`, `promo-edit.mp4` |

All five programs passed `linefx check --json` and `linefx lint`. The MP4 was
5.2 seconds with H.264 video and AAC audio. The WebM was 3 seconds, VP9, and
1920x400. The acceptance project and media are in the session's isolated
`files/phase6-fresh-agent/project` directory; they are test artifacts, not
repository examples.

## Mistakes recorded by the agent

1. It guessed `linefx snapshot --help` and `linefx export --help`. The CLI
   returned `Unknown snapshot option "--help"` and `Unknown export option
   "--help"`. Use `linefx --help` or `linefx docs`; subcommands have no help
   option.
2. It guessed `easing outCubic`. The parser reported
   `Unknown easing "outcubic"` (`LINEFX-P001`, line 7). Supported easing names
   are now enumerated in `linefx docs`.
3. It put `rotate 45` in a shape style. The parser reported
   `I don't recognize "rotate" in this shape's style` (`LINEFX-P001`, line 3).
   Transforms are separate statements such as `rotate mark by 45`.
4. It guessed the placement of `in safe`; the parser reported
   `I don't recognize "in" as a statement` (`LINEFX-P001`, line 5). A layout
   clause belongs inside a shape declaration, after its optional name and
   before `at`, for example `text heading "Hello" in safe at center size 48`.
   The exact failed source line was not retained.
5. It used `loop 6s`. The parser reported `Expected "times"` (`LINEFX-P001`,
   line 3). Use `loop 6 times` or `loop forever`.
6. It used hyphens in identifiers such as `shot-a` and `shot-b`. The clip
   parser then reported `Expected "from"` (`LINEFX-P001`, line 2). Use
   underscore or camel-case identifiers; keep hyphens only inside quoted
   file paths.
7. It guessed `line trunk at ... to ...`; it recorded the parser response as
   `Expected "at"` (`LINEFX-P001`, line 5). Lines use
   `line trunk from ... to ...`.
8. It guessed inline stroke-width and rotation styles and recorded
   `I don't recognize "4"` as the diagnostic. The exact attempted style was
   not retained. Stroke width is positional after the stroke color
   (`stroke ivory 3`); rotation is a separate transform or animation.
9. It referenced clips without the required inline `from "<path>" trim ...
   to ...` declaration. The parser reported `Expected "from"` (`LINEFX-P001`,
   line 5). Each clip statement declares its own local source and trim.
10. It supplied polygon coordinates without the required comma-separated
    point pairs. The parser reported `A polygon needs at least three points`
    (`LINEFX-P001`, line 7). Use at least three pairs, e.g.
    `points 0 -20, 20 0, 0 20`.
11. The first promo draft omitted `canvas` and repeated the implicit text name
    `caption`. The checks reported `This program doesn't set up a canvas`
    (`LINEFX-S004`) and `The shape "__linefx_m0_caption" is defined more than
    once` (`LINEFX-S002`). Add a canvas and give distinct text layers unique
    names.
12. It tried `linefx snapshot ... --transparent`. The CLI reported
    `Unknown snapshot option "--transparent"`. Transparent stills use
    `linefx export ... --format png --transparent`.
13. It tried `--duration` with PNG export. The CLI reported
    `--duration is supported only with animated GIF, WebM, or MP4 output`.
    Remove `--duration` for a still image.
14. The agent reported a text-alignment guess, but did not retain the exact
    source or diagnostic. v1 has no text-alignment style; text is always
    centered on its position. This is now called out as a language gap.
15. During the post-test visual correction, I first wrote
    `in safe at center 880` to mean "center x, y=880". The parser reported
    `Expected "size"` because `center` is a complete anchor, not half of a
    numeric coordinate pair. I corrected it to `in safe at 476 880`.
16. A manual export probe used `--time 1.5s`; the CLI correctly reported
    `--time must be a non-negative integer number of milliseconds.` The
    corrected export form is `--time 1500`; snapshot accepts `1.5s`.

## Review finding and reference updates

Rendered-frame review found design errors that `check` and `lint` did not
catch: Nimbus declared a layout but did not opt most shapes into it, and
treated left-side coordinates as if they were text/rectangle top-left
positions. The lower third also placed long text at x=72; because text is
centered there, the name and role were clipped on the left. The reference now
shows the exact `in safe` placement and explains center anchoring; authors
still need to inspect a snapshot because lint geometry is estimated.

The CLI reference, generated project guidance, and skill template now spell out
the failed forms, supported syntax, and the difference between snapshot times
(`2s`, `250ms`) and export `--time` (integer milliseconds). The full grammar
and text alignment gap are documented in `SPEC.md` and `LANGUAGE-GAPS.md`.

## Verification notes

- All five sources passed check and lint; still and video snapshots and the
  requested MP4/WebM files were created.
- The PNG alpha export decoded as RGBA with transparent, partial, and opaque
  samples.
- For WebM, `ffprobe` reports `yuv420p` even though the stream carries
  `alpha_mode=1`; that pixel-format field alone does not confirm the auxiliary
  VP9 alpha plane. Browser playback was verified instead: at 1.6277 seconds,
  Chromium decoded the corrected 1920x400 WebM with alpha values from 0 to 255
  (560,748 transparent, 11,096 partial, 196,156 opaque pixels).
- Both generated source files were corrected in the isolated project using
  the now-documented center anchors and layout placement, then rechecked and
  re-exported. The original mistakes remain recorded above.
