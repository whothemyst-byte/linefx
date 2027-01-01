# Changelog

## Unreleased

- Added fixed social/video canvas presets, named coordinate layouts, and
  weighted built-in/custom text fonts with local font validation and embedding.
- Added poster, animated-poster, and transparent-overlay playground examples;
  PNG and WebM CLI export can preserve alpha with `--transparent`.
- Added `--duration` for finite exports from `loop forever` programs.
- Renamed the active product, CLI, package metadata, documentation, examples,
  playground, and VS Code support to LineFX (`linefx`, `.lfx`).
- Kept `.motif` source and module loading with non-fatal `LINEFX-W001`
  deprecation warnings, plus compatibility aliases for legacy CLI/API names.
- No package was published, no npm package was deprecated, and the GitHub
  repository was not renamed.

## 1.0.2 - prepared 2027-01-01

- Keep clip audio by default with clip `volume` and `mute` controls; accept MP4
  audio sources.
- Discover Chrome/Chromium on macOS and Linux and support `LINEFX_CHROME`.
- Bound Chrome/FFmpeg subprocesses and print export progress.
- Render and verify actual PNG and MP4 files in the Linux/macOS/Windows CI
  matrix; the render check fails if browser, FFmpeg, or H.264 support is absent.
- Exclude internal planning, audit, and launch reports from the npm package.
- Drafted a `.motif` language deprecation notice; no notice was issued.
- Not published. Publication and any deprecation action require explicit
  approval.

## 0.1-alpha release preparation - 2026-12-30

- Defined alpha exit criteria for the core language, CLI check/build,
  playground, 30 examples, tests, and production build.
- Added alpha release notes and a release checklist for artifact-only
  preparation.

## 0.9-beta release preparation - 2026-12-30

- Defined beta exit criteria for Phase 4 tooling, Phase 5 quality/safety,
  documentation website, cross-platform CI, and open-source files.
- Added beta release notes and launch/demo preparation documents.

## 1.0 release preparation - 2026-12-30

- Defined 1.0 exit criteria for public package installation, tutorial,
  export, bug reporting, trademark clearance, MIT licensing, and security.
- Added 1.0 release notes and a written release plan for alpha, beta, and
  1.0 gates. No package publication or public repository change was made.

## 1.0.0 - 2026-12-30

- Initial open-source release readiness for LineFX.
- MIT license and contributor governance documents.
- Cross-platform CI verification and artifact-only release workflow.

## 1.0.1 - prepared 2026-12-30

- Fixed npm bin symlink entry detection for the `motif` CLI and LSP server.
- Added Linux, macOS, and Windows CI coverage that packs the package,
  installs the tarball in an empty folder, and runs `motif --help`, `new`,
  `check`, and `build` through `npx`.
- Not published. Publication requires explicit approval.
