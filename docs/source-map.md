# dqGrid source map

src/dqgrid-core.js is the only editable JavaScript engine source.

| Edit this | Generate or verify | Consumer |
|---|---|---|
| src/dqgrid-core.js | dist/dqgrid-core.js | Browser, npm, Python assets |
| src/vendor/jquery.min.js | dist/jquery.min.js | Offline fallback loaded by dist/dqgrid.js |
| dist/dqgrid.js | dist/dqgrid.min.js | Browser/npm loader |
| dist/dqgrid.css | dist/dqgrid.min.css | Browser/npm/Python |
| api.schema.json | No generated copy | AI tools, config validation |
| python/dqgrid/__init__.py | Python wheel/sdist and integration CI | PyPI bridge |
| python/dqgrid/sbom.cdx.json | Generated from python/pyproject.toml | Python dependency inventory |
| PHP integrations/php/dqGrid.php | No generated copy | Composer bridge |
| integrations/php/sbom.cdx.json | Generated from composer.json | PHP dependency inventory |

Run npm run build after source changes. It regenerates distribution files, the release manifest, and the compact core function index. Run npm test before publishing.

The Python package intentionally contains a copy of the generated browser assets so it remains offline-capable. The tracked `python/` package is the CI source; `Release_2026.12.12_Python/` remains the local publishing workspace. The hashes in release-manifest.json and the Python release build are the synchronization check.
