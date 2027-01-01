# Contributing

Thank you for contributing to LineFX. Use focused changes, tests, and clear
commit messages.

## Setup

Requirements: Node.js 22 and npm.

```sh
npm ci
npm test
npm run build
```

## Development

- Keep changes surgical and preserve existing behavior.
- Add or update tests for behavior changes.
- Run `npm test`, `npm run build`, `npm run benchmark`, and `npm run licenses`
  before submitting.
- Browser checks require Playwright browsers; run `npm run test:dev-preview`,
  `npm run accessibility`, `npm run golden`, and `npm run cross-browser` when
  your change affects browser behavior.

## Pull requests

Use the pull request template. Explain the problem, solution, test coverage,
and any compatibility or security impact. Keep one logical change per pull
request.

## Issues and dependencies

Use the public Bug report issue template for reproducible defects; suspected
vulnerabilities must instead use the private channel in `SECURITY.md`. The
current triage owner and response expectations are documented in
`GOVERNANCE.md`.

Dependabot opens weekly npm and GitHub Actions update pull requests. Maintainers
review CI, license changes, and compatibility impact before merging. GitHub
vulnerability alerts and Dependabot security updates are enabled. Automated
updates are not merged without review.

## Conduct

All participants must follow `CODE_OF_CONDUCT.md`.
