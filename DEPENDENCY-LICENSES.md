# Dependency licenses

Direct development dependencies in `package.json` and their licenses from the
corresponding `package-lock.json` entries:

| Dependency | Version | License |
| --- | --- | --- |
| @axe-core/playwright | 4.14.1 | MPL-2.0 |
| @playwright/test | 1.66.1 | Apache-2.0 |
| @types/node | 24.19.5 | MIT |
| typescript | 5.9.3 | Apache-2.0 |
| vite | 7.3.8 | MIT |
| vitest | 5.1.2 | MIT |

## Scan method

Run `npm run licenses`. `tools/license-check.mjs` reads `package.json` and
`package-lock.json`, verifies the project license is MIT, checks every
non-root package-lock entry for a present, non-unknown license value, and
prints direct dependency versions/licenses from lockfile entries. Unknown,
missing, `UNKNOWN`, `UNLICENSED`, or `SEE LICENSE IN` values fail the check.
The command exits non-zero when any check fails.

This report covers direct development dependencies. The license checker scans
all package-lock entries, including transitive dependencies, for present
license metadata.
