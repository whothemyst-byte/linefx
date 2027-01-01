# LineFX release plan

This plan defines evidence-based gates for alpha, beta, and 1.0. It is
preparation only. It does not authorize npm publish, push, deploy, GitHub
release creation, or public repository changes.

## Alpha 0.x exit criteria

Alpha is complete when all of the following are true:

- **Core language:** the parser, semantic analyzer, IR/lowering, runtime,
  deterministic random/noise behavior, and stable diagnostic identifiers
  pass the existing test suite. A representative `.lfx` program executes
  without an unsupported-language fallback.
- **CLI check/build:** `npm run linefx -- check <example>` exits zero for a
  valid example and non-zero with a stable diagnostic for an invalid
  example; `npm run linefx -- build <example>` creates a standalone HTML
  file that opens without a backend.
- **Playground:** a fresh browser session loads the playground, chooses
  examples, edits source, updates the canvas, reports diagnostics, and
  performs PNG/WebM export where browser support exists.
- **30 examples:** all 30 numbered standalone `.lfx` files are present,
  valid, listed in the gallery, and compile/check successfully. Support
  modules remain excluded from the gallery.
- **Tests/build:** `npm test`, `npm run build`, and `npm run benchmark`
  pass from a clean checkout. The benchmark remains within the documented
  compiler/frame budgets.
- **Evidence:** a maintainer records command output, commit hash, Node/npm
  versions, and browser/OS used for the alpha gate.

## Beta 0.x exit criteria

Beta is complete when all alpha criteria remain true and:

- **Phase 4 tooling:** `new`, `fmt`, `dev`, LSP, VS Code extension, and
  existing CLI workflows have focused passing tests and documented
  commands. A clean checkout can build the CLI/server and launch the
  language server or extension fallback.
- **Phase 5 quality/safety:** fuzz/adversarial safety tests, golden-image
  checks, cross-browser tests, and accessibility tests pass; any failure
  has a regression test or documented intentional baseline update.
- **Docs website:** `npm run build:website` succeeds; install, tutorial,
  language reference, standard library, error codes, cookbook, and
  playground pages are reachable. `/playground/` serves the existing
  root playground build at that path.
- **Cross-platform CI:** CI runs tests/build/benchmark and browser suites
  on supported Windows, macOS, and Linux runners, or a documented
  maintainer matrix proves equivalent coverage. External browser/system
  dependencies are detected and documented.
- **Open-source files:** MIT `LICENSE`, `SECURITY.md`,
  `CONTRIBUTING.md`, `CODE_OF_CONDUCT.md`, `GOVERNANCE.md`, issue/PR
  templates, CI/release workflow, dependency-license report, and
  contributor ownership are present and internally consistent.
- **Evidence:** beta notes link to CI runs, clean-checkout validation,
  browser matrix, and reviewed security/quality exceptions.

## 1.0 exit criteria

1.0 is complete only when all beta criteria remain true and:

- **Public package install:** the package name is available and approved;
  a clean machine can install the published package with npm, run
  `linefx --help`, check an example, and build standalone HTML.
- **Tutorial:** the 10-minute tutorial is tested end-to-end by a new user
  on supported platforms; every command and expected output is current.
- **Export:** CLI/browser export paths are tested for supported formats,
  and missing system tools produce actionable errors. SVG/PNG/GIF/WebM/
  MP4 support is explicitly documented as available or not available.
- **Report bug:** a public bug report path is live, a bug template asks for
  version/OS/reproduction, and maintainers can receive/triage reports.
- **Trademark clearance:** a qualified federal trademark clearance search
  for "LineFX" in relevant software/computer-program classes is complete,
  conflicts are resolved or a coexistence plan is approved, and the
  package/product name decision is recorded.
- **MIT:** the root `LICENSE` is MIT, package metadata and notices agree,
  dependency licenses are checked, and redistribution/attribution
  obligations are documented.
- **Security:** a maintainer reviews the security policy, advisory/reporting
  path, dependency scan, secret scan, input/file safety, and release
  artifact integrity. Known critical/high issues are resolved or formally
  accepted with owner/date.
- **Evidence:** a signed/approved release record includes package/version,
  clean-machine install transcript, tutorial transcript, export matrix,
  trademark counsel/report reference, MIT/license report, security review,
  CI commit, and explicit publication/deploy approval.

## Gate rules

- A criterion is passed only with reproducible evidence, not intent.
- A failing criterion blocks the gate; a documented external dependency
  may be a risk only when detection, mitigation, and exit/installation
  steps are present.
- Publication, push, deploy, and public repository changes require separate
  authorization even after a gate passes.
