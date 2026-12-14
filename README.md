<p align="left">
  <img src="https://raw.githubusercontent.com/seedhanie28/dqGrid/main/assets/dqgrid-logo.jpg" alt="dqGrid" width="240">
</p>

**dqGrid** is a lightweight, plug-and-play jQuery data grid library (`dqgrid.js` + `dqgrid-core.js` + `dqgrid.css`) featuring virtual scrolling (1M–2M+ rows), Excel-style Pivot Tables, interactive Row Grouping & Subtotals, Count Distinct, Date/Numeric/IN/Between Popover Filters, Auto-Populate from JSON, 10 Color Schemes, and zero-dependency Styled `.xlsx` Export.

- **Release Line:** `2026.12.12` (npm candidate: `2026.12.12-beta.2`)
- **GitHub Repository & Full Docs:** [github.com/seedhanie28/dqGrid](https://github.com/seedhanie28/dqGrid) *(check the repo for interactive demos, PHP Laravel/CodeIgniter integration, and full changelog)*
- **Security:** See [SECURITY.md](SECURITY.md) for private vulnerability reporting and deployment guidance.
- **Verified Compatibility:** Chromium/current browser with jQuery `1.8.3`, `3.7.1`, and `4.0.0`; Chrome 109/Windows 7 and IE11 remain pending dedicated legacy-browser runs. See [docs/COMPATIBILITY.md](docs/COMPATIBILITY.md).
- **Themes:** `fluent` (BlueLight), `bootstrap`, `tailwind`, `jquery-ui`
- **Color Schemes:** `fluent-blue`, `slate`, `teal`, `emerald`, `indigo`, `cyan`, `violet`, `amber`, `rose`, `graphite` (or any custom `accentColor` hex)

---

## Folder Structure

```text
dqGrid/
├── assets/
│   ├── dqgrid-logo.jpg
│   ├── dqgrid-loader.gif
│   └── dqgrid-loader.svg
├── integrations/
│   └── php/                    # Native PHP, Laravel (ServiceProvider), CodeIgniter 3/4
├── dist/
│   ├── dqgrid.css
│   ├── dqgrid.min.css
│   ├── dqgrid.js               # Entry loader + integrity guard (dev)
│   ├── dqgrid.min.js           # Minified entry loader + integrity guard (CDN / production)
│   ├── dqgrid-core.js          # Minified core engine (keep in same folder)
│   ├── jquery.min.js            # Local offline fallback loaded by the entry loader
│   └── dqgrid-compat.js        # Optional self-cleaning preflight checker
├── src/
│   └── dqgrid-core.js          # Readable core source
├── python/                     # Tracked Python package source and CI target
│   ├── dqgrid/
│   └── pyproject.toml
├── scripts/
│   └── minify.js               # esbuild build from src/dqgrid-core.js
├── tests/
│   ├── smoke.test.js            # Node.js functional smoke tests
│   ├── security.test.js         # Security regression guards
│   ├── commonjs.test.js         # CommonJS/npm import test
│   └── browser.e2e.test.js      # Chromium browser E2E test
├── demo/
│   ├── index.html              # Docs & interactive examples portal
│   └── studio.html             # Interactive Studio & 2M-row stress test
├── api.schema.json              # Structured configuration schema
├── release-manifest.json        # Version, source, artifact, and hash manifest
├── sbom.cdx.json                # CycloneDX dependency inventory
├── llms-core-index.json         # Generated function index for AI navigation
├── llms.txt                     # Compact AI quick-reference spec
├── CHANGELOG.md
└── README.md
```

---

## Quick Start (Zero-Dependency or Existing jQuery)

Place `dqgrid.min.css`, `dqgrid.min.js`, `dqgrid-core.js`, and `jquery.min.js` in the same folder (`vendor/dqgrid/`), or load from CDN. Works **100% offline** even if jQuery is not installed: the entry loader automatically loads the local jQuery 3.7.1 MIT fallback only when `window.jQuery` is missing.

```html
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/dqgrid@2026.12.12-beta.2/dist/dqgrid.min.css">
<div id="my-grid"></div>

<script src="https://cdn.jsdelivr.net/npm/dqgrid@2026.12.12-beta.2/dist/dqgrid.min.js"></script>
<script>
  dqGrid.mount('#my-grid', {
    theme: 'fluent',
    colorScheme: 'fluent-blue',
    autoColumns: true,
    data: [
      { id: 1, name: 'Dani', department: 'Engineering', score: 100, joined_date: '2026-08-01' },
      { id: 2, name: 'Airi Satou', department: 'Finance', score: 94, joined_date: '2026-08-05' }
    ]
  });
</script>
```

*(If your project already loads jQuery, the loader uses the existing instance without replacing it. Version-specific compatibility remains subject to the matrix in `docs/COMPATIBILITY.md`.)*

### npm / CommonJS

```bash
npm install dqgrid
```

The package entry point is `dist/dqgrid.js`. In a Node test runner, provide a browser-like DOM (for example JSDOM) and load jQuery before requiring dqGrid:

```js
const { JSDOM } = require('jsdom');
const dom = new JSDOM('<!doctype html><html><body></body></html>');
global.window = dom.window;
global.document = dom.window.document;
dom.window.jQuery = require('jquery');
const dqGrid = require('dqgrid');
```

The readable JavaScript source of truth is `src/dqgrid-core.js`; the tracked Python package source is `python/`. Run `npm run build` to regenerate all JavaScript/CSS distribution files, the release manifest, and the AI function index with esbuild. Run `npm test` for version, CommonJS, security, smoke, compatibility-preflight, and Chromium E2E checks. Python CI builds/tests `python/`, while PHP CI runs Composer validation, PHP lint, and the PHP bridge security regression test.

The canonical release map is [docs/source-map.md](docs/source-map.md). The machine-readable release metadata is [release-manifest.json](release-manifest.json), and the configuration contract is [api.schema.json](api.schema.json).

Compatibility, support, API stability, backward compatibility, and migration status are documented in [docs/COMPATIBILITY.md](docs/COMPATIBILITY.md), [SUPPORT.md](SUPPORT.md), [API-STABILITY.md](API-STABILITY.md), [BACKWARD-COMPATIBILITY.md](BACKWARD-COMPATIBILITY.md), and [MIGRATION.md](MIGRATION.md).

Remote mode accepts `remote.timeout` (default 15 seconds) and `remote.headers`; requests are aborted when replaced, stale responses are ignored, and responses must contain an array in `data` or `rows`.

---

## Core Options

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `theme` | `string` | `'bootstrap'` | `'fluent'`, `'bootstrap'`, `'tailwind'`, or `'jquery-ui'`. |
| `colorScheme` | `string` | `''` | 10 presets (`'fluent-blue'`, `'slate'`, `'teal'`, `'emerald'`, `'indigo'`, `'cyan'`, `'violet'`, `'amber'`, `'rose'`, `'graphite'`). |
| `accentColor` | `string` | `''` | Custom hex color (e.g. `'#0d9488'`) with auto-generated tint gradations. |
| `height` | `number\|string` | `400` | Grid container height (`px` if number). |
| `virtualScroll` | `boolean` | `true` | `true` for virtual scroll (1M–2M+ rows); `false` for paginated mode. |
| `autoColumns` | `boolean` | `true` | Auto-builds columns & detects numbers / ISO dates when `columns` is omitted. |
| `searchMode` | `string` | `'none'` | `'none'`, `'column-picker'`, `'global'`, or `'both'`. |
| `columnFilter` | `string\|boolean` | `'popover'` | `'popover'` (Text/Number/Date with `Between` & `In`), `'row'`, or `false`. |
| `headerMenu` | `boolean` | `true` | Header `⋮` menu (Sort, Pin, Autosize, Group, Move Left/Right, Reset). |
| `sortable` | `boolean` | `true` | Click to sort; `Shift + Click` for multi-column sorting. |
| `resizable` | `boolean` | `true` | Drag column header right edge to resize width. |
| `colVis` | `boolean` | `false` | Show `Columns` visibility toggle dropdown in toolbar. |
| `rowSelect` | `string` | `'none'` | `'none'`, `'single'`, or `'multi'` (adds checkbox Select All column). |
| `copyable` / `copyMenu` | `boolean` | `true` | `Ctrl+C` copy + DBeaver-style `⋯` menu (Copy with Headers / Data / Column Names). |
| `groupable` / `groupMode` | `boolean` | `false` | Show `Group` toggle button & drag-to-group panel. |
| `groupBy` | `string\|string[]` | `''` | Field(s) to group rows by. |
| `groupSubtotal` / `subtotalMode` | `boolean` / `string` | `false` / `'group'` | Subtotal per `'group'` or per `'page'` (paginated). |
| `footerSummary` | `boolean` | `false` | Show sticky `TOTAL` row at bottom. |
| `export` | `object` | `{ enabled: false, ... }` | Split Download Button (`defaultFormat: 'csv' \| 'json' \| 'excel' \| 'parquet'`, `fileName`, `sheetName`, `handlers`). |
| `pivot` | `object` | `{ enabled: false, ... }` | Excel-style Pivot side panel (multi-level Rows, Columns, Values + `COUNT DISTINCT`). |
| `stateSave` | `boolean` | `false` | Persist `pageSize`, `sortModel`, `colFilters`, and `hiddenCols` in `localStorage`. |

