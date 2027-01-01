# Public quality evidence

This record captures the local public-quality evidence run for LineFX. It does
not claim remote GitHub Actions results or a clean-machine install on systems
that were not executed.

## Environment

- OS: Microsoft Windows 11 Pro 64-bit, build 10.0.26300
- Node.js: 24.13.0
- npm: 11.6.2
- Playwright browsers: Chromium, Firefox, and WebKit
- Evidence parent commit: `3db83cf`

## Local command results

| Command | Result |
| --- | --- |
| `npm test` | 13 test files, 135 tests passed |
| `npm run benchmark` | 2 tests passed |
| `npm run fuzz` | 1 file, 5 tests passed |
| `npm run golden` | 2 Chromium golden tests passed |
| `npm run cross-browser` | 15 tests passed across Chromium, Firefox, and WebKit |
| `npm run accessibility` | 5 Chromium accessibility tests passed; Firefox/WebKit instances intentionally skipped |
| `npm run test:dev-preview` | 1 browser dev-preview test passed |
| `npm run build` | core, CLI, and playground build passed |
| `npm run build:website` | website build passed |
| `npm run licenses` | 91 package entries checked, 0 failures |
| `npm run package-smoke` | tarball help/new/check/build/legacy compatibility smoke passed |

## Browser matrix

| Browser | Cross-browser | Accessibility | Golden |
| --- | --- | --- | --- |
| Chromium | 5 passed | 5 passed | 2 passed |
| Firefox | 5 passed | intentionally skipped | not run |
| WebKit | 5 passed | intentionally skipped | not run |

The accessibility suite is Chromium-only by test declaration. Firefox and
WebKit entries are reported as skipped rather than pass/fail evidence.

The cross-platform CI workflow also declares Linux, macOS, and Windows runners
for tests, builds, license checks, benchmarks, and package smoke. Its
GitHub-hosted runs must still be reviewed for a definitive remote CI matrix.

## Clean tarball install evidence

`npm run package-smoke` creates an empty temporary directory, packs the local
repository, initializes a separate npm project, installs the tarball, and runs:

- `linefx --help`
- `linefx new hello.lfx`
- `linefx check hello.lfx`
- `linefx build hello.lfx`
- legacy `.motif` check through the LineFX CLI

This is a clean temporary-install smoke test, not evidence of publication or a
clean clone on macOS/Linux. Public release evidence requires successful
GitHub Actions runs on all three supported OS runners and a clean clone/new-user
tutorial transcript.

## Clean-clone tutorial and exports

Verified from a fresh local Git clone at commit `04f2a24` on Windows with
Node.js 24.13.0 and npm 11.6.2:

- `npm ci`: 42 packages installed, zero reported vulnerabilities.
- `npm test`: 13 files and 135 tests passed.
- `npm run build` and `npm run build:website`: passed.
- The README first-animation program passed `linefx check` and generated
  standalone `hello.html` with `linefx build`.
- `npm run package-smoke`: passed from the clean clone.
- CLI exports generated HTML, SVG, PNG, GIF, WebM, and MP4 using the installed
  Chrome and FFmpeg tools. `export --check-tools` reported the required
  executables and encoders as available.
- With browser/tool discovery isolated, PNG export exited nonzero with the
  actionable message that a system Chrome/Chromium/Edge executable is
  required.

## GitHub Pages build

The website and playground were built locally with repository subpath bases.
The site assets resolve under `/linefx/`; the playground assets and both
website navigation links resolve under `/linefx/playground/`. The deployment
workflow and live Pages URL still require successful GitHub Actions deployment
evidence before they can be claimed as publicly available.

## Remaining release gates

- The GitHub Actions Linux/macOS/Windows and browser CI runs for the proposed
  changes must pass and be linked here after merge.
- The npm package `linefx` is not published. The current environment's npm
  session is unauthenticated, and the project name-check records that qualified
  trademark clearance is incomplete. Publication remains blocked until npm
  maintainer authentication and the documented legal clearance gate are
  satisfied.
- Deprecation of the already-published `motif-language` package remains a
  separate, unapproved action.
