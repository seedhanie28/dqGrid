# API stability policy

## Stable for the 2026.12.12 line

The public JavaScript entry points, jQuery plugin name dqGrid, dqGrid.mount, documented options in api.schema.json, Python fluent methods, and PHP view() / render() bridge methods are beta-stable.

## Experimental

Flutter, framework-specific adapters without CI coverage, custom render functions, and enterprise/commercial add-ons are experimental.

Breaking changes require a changelog entry, a migration note, and a release-line or major-version decision. Internal methods beginning with an underscore are not public API.
