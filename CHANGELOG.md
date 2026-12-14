# Changelog

## v2026.12.12
- Added a commercial support baseline with community, standard, and priority tiers; paid SLA targets require a written agreement.

- Synchronized the JavaScript runtime version, generated asset banners, compatibility checker, and release metadata.
- Added a release version consistency check to prevent publishing mismatched core and distribution artifacts.
- Made `src/dqgrid-core.js` the build source of truth and replaced the handwritten minifier with esbuild.
- Hardened grouping, pivot, selection, and filter maps against prototype-key collisions with null-prototype maps.
- Added remote request timeout, abort-on-replace, stale-response protection, response validation, and escaped error rendering.
- Added CommonJS, security regression, and Chromium browser E2E tests; synchronized generated assets into the Python package.
- Hardened Python inline HTML serialization against `</script>` and attribute-breakout payloads.
- Hardened the PHP bridge JSON/DOM-ID context and added Composer, PHP lint, and PHP security gates to CI.
- Added security reporting, contribution, and release-verification guidance for maintainers and AI-assisted changes.
- Split the offline jQuery fallback into `dist/jquery.min.js`; the loader still loads it automatically, reducing the core bundle to about 75 KB.
- Added `release-manifest.json`, `api.schema.json`, `llms-core-index.json`, a source-to-artifact map, and a manifest/hash regression test.
- Added reproducible CycloneDX SBOM generation from `package-lock.json`.
- Added a minimal runtime-only demo separate from the documentation portal.

## v2026.08.01

- **Architecture**: Split into 3 core files (`dqgrid.js` entry loader + `dqgrid-core.js` minified engine + `dqgrid.css` / `dqgrid.min.css`), plus readable source in `src/dqgrid-core.js` and `scripts/minify.js`.
- **Performance**: Virtual scroll scaled up to **1M–2M+ rows** without DOM height clamping or deep-clone overhead.
- **Filtering & Header Menu**: Modern AG-Grid-style `headerMenu` (`⋮`: Sort, Pin, Autosize, Group, Move Left/Right, Reset) and type-aware `popover` filters (Text, Number, Date) including **`Between`** and **`In (a, b, c)`**.
- **Grouping & Pivot**: Multi-level `groupBy` with drag-to-group panel, `subtotalMode` (`group` / `page`), `distinct` (Count Distinct), and Excel-style Pivot side panel with nested subtotals.
- **Export & Copy**: Built-in chunked **CSV**, **JSON**, and zero-dependency styled **`.xlsx`** (with `fileName` & `sheetName`), plus `handlers.parquet` hook and DBeaver-style `⋯` copy menu.
- **Themes & Formatting**: Added `fluent` theme, 10 `colorScheme` presets (with Win7 Chrome 109 & IE11 fallbacks), custom `accentColor`, and built-in `format` / `dateFormat` formatters.
- **Bridges**: Added PHP (Native, Laravel, CodeIgniter), Python (Dash, Flask/Django/FastAPI/Streamlit, Kivy, pywebview Desktop), and Flutter bridges.
- **Tests**: Added zero-dependency Node smoke test suite (`tests/smoke.test.js`).
