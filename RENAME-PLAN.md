# Repository and npm migration plan

**Status:** the GitHub repository rename to `whothemyst-byte/linefx` has been
completed. Package publication and npm package deprecation remain separate
approval-gated external actions.

## GitHub repository rename

Completed destination: `whothemyst-byte/linefx`.

1. Confirm that the destination repository exists under the LineFX name.
2. Keep one repository; do not create a second public repository or transfer
   ownership as part of this migration.
3. Update local `origin` URLs, clone instructions, badges, workflows, website
   links, and repository references to `whothemyst-byte/linefx`.
4. Verify the renamed repository, default branch, GitHub Pages/actions, package
   links, and the old GitHub redirect before telling users to migrate.

## npm package migration

Target package: `linefx`. Legacy package: `motif-language`.

1. Verify ownership and current registry status for both package names. Confirm
   that the published LineFX package contains the tested `.motif` compatibility
   path and migration documentation.
2. The user has authorized publishing LineFX. Before publication, require an
   authenticated npm maintainer session and complete the release gate,
   including the documented trademark-clearance criterion. Then verify
   installation, `linefx --help`, check/build, and the compatibility warning
   from a clean directory.
3. Separately obtain explicit approval to deprecate `motif-language`. Use an npm
   deprecation message directing users to `linefx`, the migration guide, and
   the compatibility window. Do not unpublish or remove existing versions.
4. Verify the registry deprecation message and preserve the old package's
   published versions for existing lockfiles and installations.

## Current gate

The GitHub repository rename is complete. LineFX package publication is
authorized but blocked until npm authentication and the release gate are
complete. Deprecating `motif-language` remains a separate action and has not
been authorized or performed.
