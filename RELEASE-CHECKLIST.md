# LineFX release checklist

Use this checklist for a local artifact-only release preparation run.
Publication, push, deploy, and public repository changes require separate
authorization.

## Before the gate

- [ ] Confirm branch/commit and clean scoped working tree.
- [ ] Confirm the release version was approved by the maintainer and recorded
      using `RELEASE-RECORD-TEMPLATE.md`.
- [ ] Create an annotated, signed `vMAJOR.MINOR.PATCH` tag for the approved
      commit; verify the signer and tag locally before dispatching the artifact
      workflow from that tag.
- [ ] Record Node/npm/OS/browser versions.
- [ ] Confirm requested gate: alpha, beta, or 1.0.
- [ ] Open `RELEASE-PLAN.md` and assign evidence owner for every criterion.
- [ ] Confirm no npm publish, push, deploy, or public repo change is requested.

## Alpha evidence

- [ ] Core language tests pass.
- [ ] `linefx check` valid/invalid behavior verified.
- [ ] `linefx build` produces standalone HTML.
- [ ] Playground load/edit/diagnostic/canvas/export smoke test passed.
- [ ] 30 numbered examples check/build successfully.
- [ ] `npm test` passed.
- [ ] `npm run build` passed.
- [ ] `npm run benchmark` passed within budgets.
- [ ] Evidence recorded with commit hash and environment.

## Beta evidence

- [ ] Every alpha criterion remains passed.
- [ ] `new`, `fmt`, `dev`, LSP, VS Code extension, and CLI workflows tested.
- [ ] Fuzz/adversarial safety tests passed.
- [ ] Golden-image suite passed or intentional baselines reviewed.
- [ ] Cross-browser suite passed on supported matrix.
- [ ] Accessibility suite passed.
- [ ] `npm run build:website` passed.
- [ ] Website install/tutorial/reference/stdlib/errors/cookbook/playground
      pages reachable.
- [ ] `/playground/` serves the existing root playground build.
- [ ] Cross-platform CI evidence recorded.
- [ ] Open-source files/templates/workflows/license report reviewed.

## 1.0 evidence

- [ ] Every beta criterion remains passed.
- [ ] Package name availability/approval recorded.
- [ ] Clean-machine public npm install and `linefx --help/check/build`
      transcript passed.
- [ ] New-user tutorial transcript passed.
- [ ] Browser/CLI export matrix passed.
- [ ] Missing-tool errors tested and actionable.
- [ ] Public bug report path live and triage owner assigned.
- [ ] Qualified federal trademark clearance/coexistence decision recorded.
- [ ] MIT license/package metadata/dependency notices consistent.
- [ ] Security review/advisory path/dependency/secret scans passed.
- [ ] Critical/high issues resolved or formally accepted with owner/date.
- [ ] Release record signed/approved with CI commit, version, tag signer,
      artifact checksums, and GitHub build-provenance attestation links.
- [ ] Verify attestations against the generated artifacts before distribution.
- [ ] Package publication, GitHub release creation, and legacy npm package
      deprecation have each received separate explicit approval.

## Final local commit

- [ ] Review diff for only requested release-preparation files.
- [ ] Run npm test/build/benchmark.
- [ ] Graphify update completed after code/docs changes.
- [ ] Commit with Co-authored-by trailer.
- [ ] Report commit hash, validation, and remaining risks.
- [ ] Do not npm publish, push, deploy, or change public repo.
