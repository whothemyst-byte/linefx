# Repository and npm migration plan

**Status:** prepared only. No repository rename, package publication, or npm
deprecation has been performed. Each external action below requires the user's
explicit approval.

## GitHub repository rename

Proposed destination: `whothemyst-byte/linefx`.

1. Before approval, check that the destination repository name is available and
   confirm the GitHub owner and repository settings.
2. With explicit approval, rename the repository in GitHub settings. Do not
   create a second public repository or transfer ownership as part of this step.
3. Update local `origin` URLs, clone instructions, badges, workflows, website
   links, and repository references to `whothemyst-byte/linefx`.
4. Verify the renamed repository, default branch, GitHub Pages/actions, package
   links, and the old GitHub redirect before telling users to migrate.

## npm package migration

Target package: `linefx`. Legacy package: `motif-language`.

1. Verify ownership and current registry status for both package names. Confirm
   that the published LineFX package contains the tested `.motif` compatibility
   path and migration documentation.
2. Obtain explicit approval to publish LineFX. Publish only after that approval,
   then verify installation, `linefx --help`, check/build, and the compatibility
   warning from a clean directory.
3. Separately obtain explicit approval to deprecate `motif-language`. Use an npm
   deprecation message directing users to `linefx`, the migration guide, and
   the compatibility window. Do not unpublish or remove existing versions.
4. Verify the registry deprecation message and preserve the old package's
   published versions for existing lockfiles and installations.

## Current gate

This implementation stage does not perform any of these registry or GitHub
actions. The user must approve the repository rename, package publication, and
legacy package deprecation as separate external actions.
