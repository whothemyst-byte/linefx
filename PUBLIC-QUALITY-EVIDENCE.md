# Public quality evidence

This record captures local checks, clean-clone verification, and linked
GitHub-hosted CI/deployment evidence for LineFX. It does not claim a public npm
installation or trademark clearance.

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

GitHub-hosted cross-platform and browser CI results are recorded below.

## Clean tarball install evidence

`npm run package-smoke` creates an empty temporary directory, packs the local
repository, initializes a separate npm project, installs the tarball, and runs:

- `linefx --help`
- `linefx new hello.lfx`
- `linefx check hello.lfx`
- `linefx build hello.lfx`
- legacy `.motif` check through the LineFX CLI

This is a clean temporary-install smoke test, not evidence of publication.
Package smoke runs passed on Linux, macOS, and Windows in the linked CI run.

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
website navigation links resolve under `/linefx/playground/`.

## Remote CI and live website

- Pull-request CI: [run 53120552942](https://github.com/whothemyst-byte/linefx/actions/runs/53120552942)
  passed Linux, macOS, Windows, browser, fuzz, and package-smoke jobs.
- Post-merge main CI: [run 53120726864](https://github.com/whothemyst-byte/linefx/actions/runs/53120726864)
  passed the same platform/browser matrix.
- GitHub Pages deployment:
  [run 53120726848](https://github.com/whothemyst-byte/linefx/actions/runs/53120726848)
  passed. The published documentation site is
  [whothemyst-byte.github.io/linefx](https://whothemyst-byte.github.io/linefx/);
  its `/playground/` route loaded the 33-example editor and preview. Browser
  export controls reported PNG and five-second WebM success.
- The repository homepage points to the live site. GitHub Issues and the
  LineFX bug template are enabled; the template assigns `@whothemyst-byte`.
  Private vulnerability reporting, vulnerability alerts, and Dependabot
  security updates are enabled.
- The `main` branch requires a pull request, all eight platform/browser/fuzz/
  package-smoke checks, and resolved conversations. Direct/admin bypass,
  force-pushes, and branch deletion are disabled; no second-person approval
  count is required while there is one named maintainer.

## Remaining release gates

- The npm package `linefx` is not published. The current environment's npm
  session is unauthenticated, and the project name-check records that qualified
  trademark clearance is incomplete. Publication remains blocked until npm
  maintainer authentication and the documented legal clearance gate are
  satisfied.
- No signed version tag or release record has been created; release artifacts
  have not been generated or attested for a public version.
- Deprecation of the already-published `motif-language` package remains a
  separate, unapproved action.
- Dependabot update pull requests are open for maintainer review; automation
  does not merge them without review.
