# Backward compatibility policy

## Current release line

The 2026.12.12 beta line preserves the documented public options and bridge entry points from the 2026.08.01 line. Generated assets from one release must be used together.

## Compatibility rules

- Patch and beta fixes must not silently remove documented options.
- Changes to remote response requirements, loader asset names, or public bridge methods require a migration note.
- Internal methods beginning with an underscore may change without compatibility guarantees.
- Legacy browser and jQuery claims remain conditional until the target appears as Verified in docs/COMPATIBILITY.md.

Breaking changes require a new release-line decision and an explicit CHANGELOG entry.
