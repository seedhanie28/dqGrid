# Migration guide

## From 2026.08.01 to 2026.12.12

- Replace the old generated distribution with all files from the same release: dqgrid.js, dqgrid.min.js, dqgrid-core.js, dqgrid.css, dqgrid.min.css, and jquery.min.js for offline use.
- Run npm run build only from the release project; edit src/dqgrid-core.js, not generated files.
- Remote responses must provide an array in data or rows. Configure remote.timeout and optional remote.headers as needed.
- Existing jQuery is reused. When absent, the loader loads the local fallback asset.
- Python and PHP inline embedding now escapes configuration and DOM identifiers for the script context.

No public option was intentionally removed in this release. Test custom column.render functions and remote response adapters before deploying.
