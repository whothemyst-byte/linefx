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
