# Governance

## Roles

- **Maintainers** review changes, merge approved pull requests, manage releases,
  and enforce the Code of Conduct.
- **Contributors** propose and review changes and participate in discussions.

## Current ownership

- **Maintainer and issue-triage owner:** [@whothemyst-byte](https://github.com/whothemyst-byte),
  the repository owner. The account is assigned new bug reports and owns
  routine triage, security reports, and release approval.
- Triage is best-effort; reports are reviewed in issue order and prioritized
  by impact, reproducibility, and security. Reporters should expect an initial
  response target of five business days, not a guaranteed service level.
- If additional maintainers are appointed, list them here and in
  `.github/CODEOWNERS`. A maintainer change requires a reviewed pull request.

## Decisions

Maintainers make routine decisions by consensus. When consensus cannot be
reached, the maintainers vote; a simple majority decides. Changes to
compatibility promises, governance, or the license require a two-thirds
maintainer vote.

## Issue triage

- Public reproducible defects belong in GitHub Issues using the Bug report
  template. Include the LineFX version or commit, operating system, steps to
  reproduce, and expected versus actual behavior.
- The maintainer confirms or requests reproduction details, applies the
  relevant issue labels, and records a disposition (accepted, needs
  information, duplicate, or declined) in the issue.
- Do not post suspected vulnerabilities in public issues. Use the private
  reporting process in `SECURITY.md`.

## Main branch protection

The `main` branch requires pull requests and passing platform, browser, fuzz,
and package-smoke CI checks. Direct pushes, force pushes, deletions, and
administrator bypass are disabled. Since the project currently has one named
maintainer, a separate approval-count requirement is not enabled; the
maintainer reviews and merges pull requests after checks pass.

## Contributions

All changes enter through pull requests. Maintainers may request changes,
decline proposals, or revert changes that violate compatibility, security, or
project standards.

## Releases

Releases are prepared and approved by the maintainer. Each version must have a
reviewed release record, a signed annotated `vMAJOR.MINOR.PATCH` tag, passing
CI, and verified GitHub build provenance for its artifacts. The release
workflow creates artifacts only; publishing packages and creating GitHub
releases require separate authorization. See `RELEASE-CHECKLIST.md`.

## Dependencies

Dependabot proposes weekly npm and GitHub Actions updates. Maintainers review
the update, CI results, license impact, and changelog or compatibility impact
before merging. GitHub vulnerability alerts and Dependabot security updates are
enabled; security updates are prioritized. No update is merged solely because
automation opened a pull request.

## Vacancies and succession

Maintainers may invite contributors who demonstrate sustained, constructive
participation. Maintainer removal requires a two-thirds vote of the other
maintainers.
